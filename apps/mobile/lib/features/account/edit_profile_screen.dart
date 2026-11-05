import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:go_router/go_router.dart';
import 'package:provider/provider.dart';

import '../../app/theme.dart';
import '../../core/api_client.dart';
import '../../core/session.dart';
import '../../data/design_samples.dart';
import '../../shared/form_widgets.dart';
import '../../shared/widgets.dart';

/// Edit profile, as in the design. Name and phone are saved. Username and bio are placeholders until the API has them.
class EditProfileScreen extends StatefulWidget {
  const EditProfileScreen({super.key});

  @override
  State<EditProfileScreen> createState() => _EditProfileScreenState();
}

class _EditProfileScreenState extends State<EditProfileScreen> {
  late final _name = TextEditingController(
    text: context.read<SessionController>().me?.fullName ?? '',
  );
  late final _phone = TextEditingController(
    text: context.read<SessionController>().me?.phone ?? '',
  );
  late final _email = TextEditingController(
    text: context.read<SessionController>().me?.email ?? '',
  );
  final _username = TextEditingController(text: sampleUsername);
  final _bio = TextEditingController(text: sampleBio);
  bool _busy = false;
  String? _error;

  @override
  void dispose() {
    for (final c in [_name, _phone, _email, _username, _bio]) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _save() async {
    final session = context.read<SessionController>();
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await session.api.updateMe(
        fullName: _name.text.trim(),
        phone: _phone.text.trim(),
      );
      await session.refreshMe();
      if (mounted) Navigator.of(context).maybePop();
    } on ApiException catch (error) {
      if (mounted) setState(() => _error = error.message);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final name = _name.text.trim();
    final initials = name.isEmpty
        ? '?'
        : name
              .split(RegExp(r'\s+'))
              .where((p) => p.isNotEmpty)
              .take(2)
              .map((p) => p[0].toUpperCase())
              .join();
    return Scaffold(
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(20, 56, 20, 0),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                children: [
                  IconCircleButton(
                    icon: LucideIcons.chevronLeft,
                    semanticLabel: 'Back',
                    onTap: () => context.canPop()
                        ? context.pop()
                        : context.go('/account'),
                  ),
                  const SizedBox(width: 14),
                  Expanded(
                    child: Text(
                      'Edit profile',
                      style: SokoniText.title(size: 24),
                    ),
                  ),
                  GestureDetector(
                    onTap: _busy ? null : _save,
                    child: Text('Save', style: SokoniText.link(size: 15)),
                  ),
                ],
              ),
              const SizedBox(height: 22),
              Expanded(
                child: ListView(
                  padding: EdgeInsets.zero,
                  children: [
                    Center(child: InitialsAvatar(initials: initials, size: 96)),
                    const SizedBox(height: 18),
                    SokoniTextField(
                      controller: _name,
                      label: 'Full name',
                      onChanged: (_) => setState(() {}),
                    ),
                    const SizedBox(height: 18),
                    SokoniTextField(controller: _username, label: 'Username'),
                    const SizedBox(height: 18),
                    SokoniTextField(
                      controller: _email,
                      label: 'Email',
                      readOnly: true,
                    ),
                    const SizedBox(height: 18),
                    SokoniTextField(
                      controller: _phone,
                      label: 'Phone',
                      keyboardType: TextInputType.phone,
                    ),
                    const SizedBox(height: 18),
                    SokoniTextField(
                      controller: _bio,
                      label: 'Bio',
                      maxLines: 4,
                    ),
                    if (_error != null) ...[
                      const SizedBox(height: 12),
                      Text(
                        _error!,
                        style: SokoniText.small(color: SokoniColors.danger),
                      ),
                    ],
                  ],
                ),
              ),
              Padding(
                padding: const EdgeInsets.only(bottom: 40, top: 12),
                child: PrimaryButton(
                  label: _busy ? 'Saving…' : 'Save changes',
                  onPressed: _busy ? null : _save,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
