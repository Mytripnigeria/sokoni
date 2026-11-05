import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:go_router/go_router.dart';

import '../../app/theme.dart';
import '../../core/api_client.dart';
import '../../core/api_context.dart';
import '../../core/async_view.dart';
import '../../data/models.dart';
import '../../shared/form_widgets.dart';
import '../../shared/widgets.dart';

/// Add bank account, as in the design. The account name is checked with the bank before it is saved.
class AddBankAccountScreen extends StatefulWidget {
  const AddBankAccountScreen({super.key});

  @override
  State<AddBankAccountScreen> createState() => _AddBankAccountScreenState();
}

class _AddBankAccountScreenState extends State<AddBankAccountScreen> {
  final _number = TextEditingController();
  String? _bankCode;
  bool _busy = false;
  String? _error;

  @override
  void dispose() {
    _number.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    final code = _bankCode;
    final number = _number.text.trim();
    if (code == null) {
      setState(() => _error = 'Choose a bank');
      return;
    }
    if (!RegExp(r'^\d{10}$').hasMatch(number)) {
      setState(() => _error = 'Account numbers have 10 digits');
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await context.api.addBankAccount(bankCode: code, accountNumber: number);
      if (mounted) Navigator.of(context).pop(true);
    } on ApiException catch (error) {
      if (mounted) setState(() => _error = error.message);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: SafeArea(
        child: AsyncView<List<Bank>>(
          load: () => context.api.banks(),
          builder: (context, banks, _) => Padding(
            padding: const EdgeInsets.fromLTRB(20, 56, 20, 0),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Row(
                  children: [
                    IconCircleButton(
                      icon: LucideIcons.x,
                      semanticLabel: 'Close',
                      onTap: () => context.canPop()
                          ? context.pop()
                          : context.go('/payouts'),
                    ),
                    const SizedBox(width: 14),
                    Text('Add bank account', style: SokoniText.title(size: 24)),
                  ],
                ),
                const SizedBox(height: 22),
                const FieldLabel('Bank'),
                const SizedBox(height: 8),
                Container(
                  height: 52,
                  padding: const EdgeInsets.symmetric(horizontal: 16),
                  decoration: BoxDecoration(
                    color: SokoniColors.surface,
                    borderRadius: BorderRadius.circular(16),
                    border: Border.all(color: SokoniColors.outline),
                  ),
                  child: DropdownButtonHideUnderline(
                    child: DropdownButton<String>(
                      value: _bankCode,
                      isExpanded: true,
                      hint: Text(
                        'Choose your bank',
                        style: SokoniText.body(
                          size: 15,
                          color: SokoniColors.muted,
                        ),
                      ),
                      style: SokoniText.body(size: 15),
                      items: [
                        for (final bank in banks)
                          DropdownMenuItem(
                            value: bank.code,
                            child: Text(bank.name),
                          ),
                      ],
                      onChanged: (value) => setState(() => _bankCode = value),
                    ),
                  ),
                ),
                const SizedBox(height: 18),
                SokoniTextField(
                  controller: _number,
                  label: 'Account number',
                  hint: '10 digits',
                  keyboardType: TextInputType.number,
                  focused: _number.text.isNotEmpty,
                  onChanged: (_) => setState(() {}),
                ),
                const SizedBox(height: 18),
                Container(
                  padding: const EdgeInsets.all(18),
                  decoration: BoxDecoration(
                    color: SokoniColors.mint,
                    borderRadius: BorderRadius.circular(22),
                  ),
                  child: Text(
                    'We check the account name with your bank when you save. Your account number is encrypted and never shown to buyers.',
                    style: SokoniText.small(
                      color: SokoniColors.forest,
                    ).copyWith(height: 1.5),
                  ),
                ),
                if (_error != null) ...[
                  const SizedBox(height: 12),
                  Text(
                    _error!,
                    style: SokoniText.small(color: SokoniColors.danger),
                  ),
                ],
                const Spacer(),
                Padding(
                  padding: const EdgeInsets.only(bottom: 40),
                  child: PrimaryButton(
                    label: _busy ? 'Checking account…' : 'Save account',
                    onPressed: _busy ? null : _save,
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
