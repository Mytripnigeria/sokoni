import 'package:flutter/foundation.dart';
import 'package:shared_preferences/shared_preferences.dart';

/// The state the buyer is browsing in. Null means all of Nigeria. Saved on this device.
class LocationController extends ChangeNotifier {
  static const _key = 'sokoni.location.state';
  static const _defaultState = 'Lagos';

  String? _state = _defaultState;
  bool _restored = false;

  String? get state => _state;
  bool get restored => _restored;

  /// Reads the saved choice. A missing or unreadable preference falls back to Lagos.
  Future<void> restore() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final saved = prefs.getString(_key);
      _state = saved == null ? _defaultState : (saved.isEmpty ? null : saved);
    } catch (_) {
      _state = _defaultState;
    } finally {
      _restored = true;
      notifyListeners();
    }
  }

  Future<void> select(String? state) async {
    _state = state;
    notifyListeners();
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(_key, state ?? '');
    } catch (_) {
      // Keeping the choice for this session is enough when storage is unavailable.
    }
  }
}
