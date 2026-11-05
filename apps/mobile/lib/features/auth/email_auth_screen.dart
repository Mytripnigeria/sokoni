import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:provider/provider.dart';

import '../../app/theme.dart';
import '../../core/api_client.dart';
import '../../core/session.dart';
import '../../shared/form_widgets.dart';
import '../../shared/widgets.dart';

/// Create an account or log in with an email and password. Google sign-in stays on the sign-in screen.
class EmailAuthScreen extends StatefulWidget {
  const EmailAuthScreen({
    super.key,
    required this.createAccount,
    this.next = '',
  });

  final bool createAccount;

  /// Where to go after signing in. Empty means the home screen.
  final String next;

  @override
  State<EmailAuthScreen> createState() => _EmailAuthScreenState();
}

class _EmailAuthScreenState extends State<EmailAuthScreen> {
  static final _emailPattern = RegExp(r'^[^@\s]+@[^@\s]+\.[^@\s]+$');

  late bool _createAccount = widget.createAccount;
  final _name = TextEditingController();
  final _email = TextEditingController();
  final _password = TextEditingController();
  bool _busy = false;
  String? _error;

  @override
  void dispose() {
    _name.dispose();
    _email.dispose();
    _password.dispose();
    super.dispose();
  }

  /// The first problem with the form, or null when it can be sent.
  String? _problem() {
    if (_createAccount && _name.text.trim().length < 2) {
      return 'Enter the name buyers will see.';
    }
    if (!_emailPattern.hasMatch(_email.text.trim())) {
      return 'Enter a valid email address.';
    }
    if (_createAccount && _password.text.length < 8) {
      return 'Use at least 8 characters for your password.';
    }
    if (!_createAccount && _password.text.isEmpty) {
      return 'Enter your password.';
    }
    return null;
  }

  Future<void> _submit() async {
    final problem = _problem();
    if (problem != null) {
      setState(() => _error = problem);
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
    });
    final session = context.read<SessionController>();
    try {
      if (_createAccount) {
        await session.signUpWithEmail(
          email: _email.text.trim(),
          password: _password.text,
          fullName: _name.text.trim(),
        );
      } else {
        await session.signInWithEmail(
          email: _email.text.trim(),
          password: _password.text,
        );
      }
      if (mounted) context.go(widget.next.isEmpty ? '/home' : widget.next);
    } on ApiException catch (error) {
      if (mounted) setState(() => _error = error.message);
    } catch (_) {
      if (mounted) {
        setState(
          () => _error =
              'Could not reach Sokoni. Check your connection and try again.',
        );
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  String get _googleRoute => Uri(
    path: '/auth',
    queryParameters: {if (widget.next.isNotEmpty) 'next': widget.next},
  ).toString();

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.fromLTRB(20, 12, 20, 24),
          children: [
            Row(
              children: [
                IconCircleButton(
                  icon: LucideIcons.chevronLeft,
                  semanticLabel: 'Back',
                  onTap: () => context.canPop()
                      ? context.pop()
                      : context.go(_googleRoute),
                ),
              ],
            ),
            const SizedBox(height: 28),
            Text(
              _createAccount ? 'Create your account' : 'Welcome back',
              style: SokoniText.title(size: 30).copyWith(height: 1.15),
            ),
            const SizedBox(height: 8),
            Text(
              _createAccount
                  ? 'Buy and sell on Sokoni with your email and a password.'
                  : 'Log in with the email and password you signed up with.',
              style: SokoniText.small(),
            ),
            const SizedBox(height: 24),
            _ModeToggle(
              createAccount: _createAccount,
              onChanged: (value) => setState(() {
                _createAccount = value;
                _error = null;
              }),
            ),
            const SizedBox(height: 24),
            if (_createAccount) ...[
              SokoniTextField(
                label: 'Full name',
                controller: _name,
                hint: 'Ada Nwosu',
                keyboardType: TextInputType.name,
              ),
              const SizedBox(height: 16),
            ],
            SokoniTextField(
              label: 'Email',
              controller: _email,
              hint: 'you@example.com',
              keyboardType: TextInputType.emailAddress,
            ),
            const SizedBox(height: 16),
            SokoniTextField(
              label: 'Password',
              controller: _password,
              hint: _createAccount ? 'At least 8 characters' : 'Your password',
              obscureText: true,
            ),
            if (_error != null) ...[
              const SizedBox(height: 14),
              Text(
                _error!,
                style: SokoniText.small(color: SokoniColors.danger),
              ),
            ],
            const SizedBox(height: 24),
            PrimaryButton(
              label: _busy
                  ? 'Please wait…'
                  : _createAccount
                  ? 'Create account'
                  : 'Log in',
              onPressed: _busy ? null : _submit,
            ),
            const SizedBox(height: 12),
            GhostButton(
              label: 'Continue with Google',
              onPressed: _busy ? null : () => context.go(_googleRoute),
            ),
          ],
        ),
      ),
    );
  }
}

/// Two-way switch between creating an account and logging in.
class _ModeToggle extends StatelessWidget {
  const _ModeToggle({required this.createAccount, required this.onChanged});

  final bool createAccount;
  final ValueChanged<bool> onChanged;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(4),
      decoration: BoxDecoration(
        color: SokoniColors.surface,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: SokoniColors.outline),
      ),
      child: Row(
        children: [
          _Segment(
            label: 'Create account',
            selected: createAccount,
            onTap: () => onChanged(true),
          ),
          _Segment(
            label: 'Log in',
            selected: !createAccount,
            onTap: () => onChanged(false),
          ),
        ],
      ),
    );
  }
}

class _Segment extends StatelessWidget {
  const _Segment({
    required this.label,
    required this.selected,
    required this.onTap,
  });

  final String label;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Expanded(
      child: GestureDetector(
        onTap: onTap,
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 180),
          height: 42,
          alignment: Alignment.center,
          decoration: BoxDecoration(
            color: selected ? SokoniColors.forest : Colors.transparent,
            borderRadius: BorderRadius.circular(12),
          ),
          child: Text(
            label,
            style: SokoniText.body(
              size: 14,
              weight: FontWeight.w600,
              color: selected ? SokoniColors.lime : SokoniColors.body,
            ),
          ),
        ),
      ),
    );
  }
}
