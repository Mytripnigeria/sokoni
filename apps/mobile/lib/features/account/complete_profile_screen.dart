import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:go_router/go_router.dart';
import 'package:provider/provider.dart';

import '../../app/theme.dart';
import '../../core/api_client.dart';
import '../../core/session.dart';
import '../../shared/form_widgets.dart';
import '../../shared/widgets.dart';

/// Google does not give us a phone number. Buyers and sellers add one before checkout or publishing.
class CompleteProfileScreen extends StatefulWidget {
  const CompleteProfileScreen({super.key, this.next});

  final String? next;

  @override
  State<CompleteProfileScreen> createState() => _CompleteProfileScreenState();
}

class _CompleteProfileScreenState extends State<CompleteProfileScreen> {
  final _name = TextEditingController();
  final _phone = TextEditingController();
  bool _busy = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    final me = context.read<SessionController>().me;
    _name.text = me?.fullName ?? '';
    _phone.text = me?.phone ?? '';
  }

  @override
  void dispose() {
    _name.dispose();
    _phone.dispose();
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
      if (!mounted) return;
      final next = widget.next;
      context.go(next == null || next.isEmpty ? '/home' : next);
    } on ApiException catch (error) {
      if (mounted) setState(() => _error = error.message);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        backgroundColor: Colors.transparent,
        elevation: 0,
        leading: IconButton(
          icon: const Icon(LucideIcons.arrowLeft),
          onPressed: () => context.go('/home'),
        ),
      ),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.fromLTRB(20, 8, 20, 24),
          children: [
            const PageTitle('Finish your profile', size: 26),
            const SizedBox(height: 8),
            const Text(
              'We share your phone number with the courier, so they can reach you about a delivery.',
              style: TextStyle(
                fontSize: 14,
                height: 1.45,
                color: SokoniColors.body,
              ),
            ),
            const SizedBox(height: 22),
            SokoniTextField(controller: _name, label: 'Full name'),
            const SizedBox(height: 14),
            SokoniTextField(
              controller: _phone,
              label: 'Phone number',
              hint: '0803 000 0000',
              keyboardType: TextInputType.phone,
            ),
            if (_error != null) ...[
              const SizedBox(height: 14),
              Text(
                _error!,
                style: const TextStyle(
                  color: SokoniColors.danger,
                  fontSize: 13,
                ),
              ),
            ],
            const SizedBox(height: 26),
            PrimaryButton(
              label: _busy ? 'Saving…' : 'Save and continue',
              onPressed: _busy ? null : _save,
            ),
          ],
        ),
      ),
    );
  }
}
