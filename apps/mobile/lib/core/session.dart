import 'package:flutter/foundation.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

import '../data/models.dart';
import '../data/sokoni_api.dart';

/// Who is signed in. Restores the session from secure storage at launch and clears it on sign-out or 401.
class SessionController extends ChangeNotifier {
  SessionController({FlutterSecureStorage? storage})
    : _storage = storage ?? const FlutterSecureStorage();

  static const _tokenKey = 'sokoni.session';
  final FlutterSecureStorage _storage;
  String? _token;
  Me? _me;
  bool _restored = false;

  late final SokoniApi api = SokoniApi(
    tokenProvider: () => _token,
    onUnauthorized: _expire,
  );

  String? get token => _token;
  Me? get me => _me;
  bool get isSignedIn => _token != null && _me != null;
  bool get restored => _restored;

  /// Reads the stored token and loads the profile. A stale token is dropped, not shown as an error.
  Future<void> restore() async {
    try {
      _token = await _storage.read(key: _tokenKey);
      if (_token != null) _me = await api.me();
    } catch (_) {
      await _clear();
    } finally {
      _restored = true;
      notifyListeners();
    }
  }

  /// Exchanges an ID token (from Google, or the dev identity) for a Sokoni session.
  Future<void> signInWithIdToken(String idToken) async {
    await _adopt(await api.signInWithGoogle(idToken));
  }

  /// Creates an account with an email and password, and signs in as it.
  Future<void> signUpWithEmail({
    required String email,
    required String password,
    required String fullName,
  }) async {
    await _adopt(
      await api.signUpWithEmail(
        email: email,
        password: password,
        fullName: fullName,
      ),
    );
  }

  /// Signs in with an email and password.
  Future<void> signInWithEmail({
    required String email,
    required String password,
  }) async {
    await _adopt(await api.signInWithEmail(email: email, password: password));
  }

  Future<void> _adopt(SignInResult result) async {
    _token = result.accessToken;
    await _storage.write(key: _tokenKey, value: _token);
    _me = await api.me();
    notifyListeners();
  }

  Future<void> refreshMe() async {
    _me = await api.me();
    notifyListeners();
  }

  Future<void> signOut() async {
    await _clear();
    notifyListeners();
  }

  void _expire() {
    if (_token == null) return;
    _clear().then((_) => notifyListeners());
  }

  Future<void> _clear() async {
    _token = null;
    _me = null;
    await _storage.delete(key: _tokenKey).catchError((_) {});
  }
}
