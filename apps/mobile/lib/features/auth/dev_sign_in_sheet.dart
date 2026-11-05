import 'package:flutter/material.dart';

import '../../app/theme.dart';
import '../../shared/form_widgets.dart';
import '../../shared/widgets.dart';

typedef DevIdentity = ({String email, String name});

/// Asks for an email and name for the API's dev identity. Only shown when the build sets DEV_SIGN_IN.
Future<DevIdentity?> showDevSignInSheet(BuildContext context) {
  return showModalBottomSheet<DevIdentity>(
    context: context,
    isScrollControlled: true,
    backgroundColor: SokoniColors.surface,
    builder: (sheetContext) => Padding(
      padding: EdgeInsets.fromLTRB(
        22,
        20,
        22,
        MediaQuery.viewInsetsOf(sheetContext).bottom + 24,
      ),
      child: const _DevSignInForm(),
    ),
  );
}

class _DevSignInForm extends StatefulWidget {
  const _DevSignInForm();

  @override
  State<_DevSignInForm> createState() => _DevSignInFormState();
}

class _DevSignInFormState extends State<_DevSignInForm> {
  final _email = TextEditingController(text: 'tunde@demo.sokoni.test');
  final _name = TextEditingController(text: 'Tunde Adeyemi');

  @override
  void dispose() {
    _email.dispose();
    _name.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        const PageTitle('Dev sign-in', size: 22),
        const SizedBox(height: 6),
        const Text(
          'Signs in as this identity on the mock backend. Use a different email to get a separate account.',
          style: TextStyle(
            fontSize: 13,
            color: SokoniColors.muted,
            height: 1.4,
          ),
        ),
        const SizedBox(height: 16),
        SokoniTextField(
          controller: _email,
          label: 'Email',
          keyboardType: TextInputType.emailAddress,
        ),
        const SizedBox(height: 12),
        SokoniTextField(controller: _name, label: 'Full name'),
        const SizedBox(height: 18),
        PrimaryButton(
          label: 'Sign in',
          onPressed: () => Navigator.of(
            context,
          ).pop((email: _email.text.trim(), name: _name.text.trim())),
        ),
      ],
    );
  }
}
