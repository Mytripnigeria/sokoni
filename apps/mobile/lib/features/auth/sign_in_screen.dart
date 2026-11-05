import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:go_router/go_router.dart';
import 'package:google_sign_in/google_sign_in.dart';
import 'package:provider/provider.dart';

import '../../app/theme.dart';
import '../../core/config.dart';
import '../../core/session.dart';
import '../../shared/widgets.dart';
import 'dev_sign_in_sheet.dart';

/// Sign up or log in. Google is the sign-in method available right now.
class SignInScreen extends StatefulWidget {
  const SignInScreen({super.key});

  @override
  State<SignInScreen> createState() => _SignInScreenState();
}

class _SignInScreenState extends State<SignInScreen> {
  bool _busy = false;
  String? _error;

  String get _next =>
      GoRouterState.of(context).uri.queryParameters['next'] ?? '';

  void _afterSignIn() {
    context.go(_next.isEmpty ? '/home' : _next);
  }

  void _openEmail({required bool createAccount}) {
    context.go(
      Uri(
        path: '/auth/email',
        queryParameters: {
          'mode': createAccount ? 'signup' : 'login',
          if (_next.isNotEmpty) 'next': _next,
        },
      ).toString(),
    );
  }

  Future<void> _continueWithGoogle() async {
    if (googleServerClientId.isEmpty) {
      setState(() => _error = 'Google sign-in is not set up in this build.');
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final google = GoogleSignIn.instance;
      await google.initialize(serverClientId: googleServerClientId);
      final account = await google.authenticate();
      final idToken = account.authentication.idToken;
      if (idToken == null) {
        throw StateError('Google did not return an ID token');
      }
      if (!mounted) return;
      await context.read<SessionController>().signInWithIdToken(idToken);
      if (mounted) _afterSignIn();
    } on GoogleSignInException catch (error) {
      if (mounted && error.code != GoogleSignInExceptionCode.canceled) {
        setState(() => _error = 'Google sign-in did not finish. Try again.');
      }
    } catch (error) {
      if (mounted) setState(() => _error = error.toString());
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _devSignIn() async {
    final session = context.read<SessionController>();
    final details = await showDevSignInSheet(context);
    if (details == null || !mounted) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await session.signInWithIdToken('dev:${details.email}|${details.name}');
      if (mounted) _afterSignIn();
    } catch (error) {
      if (mounted) setState(() => _error = error.toString());
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(20, 12, 20, 24),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                children: [
                  IconCircleButton(
                    icon: LucideIcons.chevronLeft,
                    semanticLabel: 'Back',
                    onTap: () => context.go('/home'),
                  ),
                  const Spacer(),
                  TextButton(
                    onPressed: () => context.go('/home'),
                    child: Text('Skip ›', style: SokoniText.link()),
                  ),
                ],
              ),
              const SizedBox(height: 36),
              Text(
                'Sign up or log in to buy or sell your products',
                style: SokoniText.title(size: 30).copyWith(height: 1.15),
              ),
              const SizedBox(height: 32),
              const FieldLabel('Sign up with your phone or email'),
              const SizedBox(height: 12),
              PrimaryButton(
                label: 'Sign up',
                onPressed: _busy ? null : () => _openEmail(createAccount: true),
              ),
              const SizedBox(height: 12),
              Center(
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text(
                      'Already have an account? ',
                      style: SokoniText.small(),
                    ),
                    GestureDetector(
                      onTap: _busy
                          ? null
                          : () => _openEmail(createAccount: false),
                      child: Text('Log in', style: SokoniText.link()),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 36),
              const FieldLabel('More ways to sign up'),
              const SizedBox(height: 12),
              GhostButton(
                label: 'Continue with Google',
                onPressed: _busy ? null : _continueWithGoogle,
              ),
              const SizedBox(height: 12),
              GhostButton(
                label: 'Continue with Apple',
                onPressed: () => ScaffoldMessenger.of(context).showSnackBar(
                  const SnackBar(
                    content: Text('Apple sign-in is coming soon.'),
                  ),
                ),
              ),
              if (_error != null) ...[
                const SizedBox(height: 14),
                Text(
                  _error!,
                  textAlign: TextAlign.center,
                  style: SokoniText.small(color: SokoniColors.danger),
                ),
              ],
              if (devSignIn) ...[
                const SizedBox(height: 12),
                GhostButton(
                  label: 'Dev sign-in (mock backend)',
                  onPressed: _busy ? null : _devSignIn,
                ),
              ],
              const Spacer(),
              Text.rich(
                TextSpan(
                  style: SokoniText.small(),
                  children: const [
                    TextSpan(text: 'By signing up, you agree to our '),
                    TextSpan(
                      text: 'Terms of Service',
                      style: TextStyle(decoration: TextDecoration.underline),
                    ),
                    TextSpan(text: ' and '),
                    TextSpan(
                      text: 'Privacy Policy',
                      style: TextStyle(decoration: TextDecoration.underline),
                    ),
                    TextSpan(text: '.'),
                  ],
                ),
                textAlign: TextAlign.center,
              ),
            ],
          ),
        ),
      ),
    );
  }
}
