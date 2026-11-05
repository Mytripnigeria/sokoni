import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:go_router/go_router.dart';

import '../../app/theme.dart';
import '../../core/api_context.dart';
import '../../core/async_view.dart';
import '../../data/models.dart';
import '../../shared/format.dart';
import '../../shared/widgets.dart';

/// Withdraw, as in the design: the available balance, an amount typed on the keypad, and the destination account.
class WithdrawScreen extends StatefulWidget {
  const WithdrawScreen({super.key});

  @override
  State<WithdrawScreen> createState() => _WithdrawScreenState();
}

class _WithdrawScreenState extends State<WithdrawScreen> {
  String _digits = '';
  String? _accountId;
  String? _error;

  int get _naira => int.tryParse(_digits) ?? 0;

  void _press(String key) {
    setState(() {
      _error = null;
      if (key == 'back') {
        _digits = _digits.isEmpty
            ? ''
            : _digits.substring(0, _digits.length - 1);
      } else if (_digits.length < 9) {
        if (_digits == '0') {
          _digits = key;
        } else {
          _digits += key;
        }
      }
    });
  }

  void _continue(Wallet wallet, List<BankAccount> accounts) {
    final kobo = _naira * 100;
    final accountId =
        _accountId ?? (accounts.isEmpty ? null : accounts.first.id);
    if (accountId == null) {
      setState(() => _error = 'Add a bank account first');
      return;
    }
    if (kobo < wallet.minimumPayoutKobo) {
      setState(
        () => _error =
            'The minimum withdrawal is ${formatKobo(wallet.minimumPayoutKobo)}',
      );
      return;
    }
    if (kobo > wallet.availableKobo) {
      setState(() => _error = 'That is more than your available balance');
      return;
    }
    context.push('/withdraw/confirm?account=$accountId&amount=$kobo');
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: SafeArea(
        bottom: false,
        child: AsyncView<(Wallet, List<BankAccount>)>(
          load: () async {
            final api = context.api;
            return (await api.wallet(), await api.bankAccounts());
          },
          builder: (context, data, _) {
            final (wallet, accounts) = data;
            final selected =
                accounts.where((a) => a.id == _accountId).firstOrNull ??
                accounts.firstOrNull;
            return Stack(
              children: [
                Positioned(
                  left: 20,
                  right: 20,
                  top: 56,
                  child: Row(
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
                          'Withdraw',
                          style: SokoniText.title(size: 24),
                        ),
                      ),
                      GestureDetector(
                        onTap: () => context.push('/withdraw/history'),
                        child: Text('History', style: SokoniText.link()),
                      ),
                    ],
                  ),
                ),
                Positioned(
                  left: 20,
                  right: 20,
                  top: 124,
                  child: Container(
                    padding: const EdgeInsets.all(16),
                    decoration: BoxDecoration(
                      color: SokoniColors.forest,
                      borderRadius: BorderRadius.circular(22),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'AVAILABLE TO WITHDRAW',
                          style: SokoniText.body(
                            size: 12,
                            color: SokoniColors.lime,
                            weight: FontWeight.w600,
                          ).copyWith(letterSpacing: 0.84),
                        ),
                        const SizedBox(height: 4),
                        Text(
                          formatKobo(wallet.availableKobo),
                          style: SokoniText.body(
                            size: 28,
                            color: SokoniColors.surface,
                            weight: FontWeight.w600,
                          ),
                        ),
                        Text(
                          'From completed sales. Minimum withdrawal ${formatKobo(wallet.minimumPayoutKobo)}.',
                          style: SokoniText.small(
                            color: const Color(0xFFC9D6CF),
                          ).copyWith(fontSize: 12),
                        ),
                      ],
                    ),
                  ),
                ),
                Positioned(
                  left: 20,
                  right: 20,
                  top: 262,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'AMOUNT',
                        style: SokoniText.body(
                          size: 12,
                          color: SokoniColors.muted,
                          weight: FontWeight.w600,
                        ).copyWith(letterSpacing: 0.84),
                      ),
                      const SizedBox(height: 6),
                      Text(
                        _digits.isEmpty
                            ? '₦0'
                            : '₦${formatNaira(_naira).substring(1)}',
                        style: SokoniText.body(
                          size: 42,
                          weight: FontWeight.w600,
                        ).copyWith(letterSpacing: -0.84),
                      ),
                      const SizedBox(height: 6),
                      Row(
                        children: [
                          Expanded(
                            child: Text(
                              selected == null
                                  ? 'No bank account yet'
                                  : 'To ${selected.bankName} •••• ${selected.accountLast4}',
                              style: SokoniText.small(),
                            ),
                          ),
                          if (accounts.length > 1)
                            GestureDetector(
                              onTap: () => setState(
                                () => _accountId =
                                    accounts[(accounts.indexOf(selected!) + 1) %
                                            accounts.length]
                                        .id,
                              ),
                              child: Text('Change', style: SokoniText.link()),
                            ),
                        ],
                      ),
                    ],
                  ),
                ),
                Positioned(
                  left: 20,
                  right: 20,
                  top: 372,
                  child: Row(
                    children: [
                      SokoniChip(
                        label: '₦100k',
                        onTap: () => setState(() => _digits = '100000'),
                      ),
                      const SizedBox(width: 8),
                      SokoniChip(
                        label: '₦500k',
                        selected: _naira == 500000,
                        onTap: () => setState(() => _digits = '500000'),
                      ),
                      const SizedBox(width: 8),
                      SokoniChip(
                        label: 'Max',
                        onTap: () => setState(
                          () => _digits = (wallet.availableKobo ~/ 100)
                              .toString(),
                        ),
                      ),
                    ],
                  ),
                ),
                Positioned(
                  left: 20,
                  right: 20,
                  top: 424,
                  child: Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 16,
                      vertical: 14,
                    ),
                    decoration: BoxDecoration(
                      color: SokoniColors.mint,
                      borderRadius: BorderRadius.circular(18),
                    ),
                    child: Row(
                      children: [
                        Expanded(
                          child: Text(
                            'Transfer fee',
                            style: SokoniText.small(color: SokoniColors.forest),
                          ),
                        ),
                        Text(
                          '${formatKobo(wallet.transferFeeKobo)} · arrives within 24 hours',
                          style: SokoniText.body(
                            size: 14,
                            color: SokoniColors.forest,
                            weight: FontWeight.w600,
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
                if (_error != null)
                  Positioned(
                    left: 20,
                    right: 20,
                    top: 476,
                    child: Text(
                      _error!,
                      style: SokoniText.small(color: SokoniColors.danger),
                    ),
                  ),
                Positioned(
                  left: 20,
                  right: 20,
                  bottom: 296,
                  child: PrimaryButton(
                    label: 'Continue',
                    onPressed: accounts.isEmpty || _naira == 0
                        ? null
                        : () => _continue(wallet, accounts),
                  ),
                ),
                Positioned(
                  left: 0,
                  right: 0,
                  bottom: 0,
                  height: 270,
                  child: _Keypad(onPress: _press),
                ),
              ],
            );
          },
        ),
      ),
    );
  }
}

/// The numeric keypad from the design: 3 columns of 52px keys, with a backspace key.
class _Keypad extends StatelessWidget {
  const _Keypad({required this.onPress});

  final ValueChanged<String> onPress;

  @override
  Widget build(BuildContext context) {
    const keys = [
      '1',
      '2',
      '3',
      '4',
      '5',
      '6',
      '7',
      '8',
      '9',
      '.',
      '0',
      'back',
    ];
    return Container(
      padding: const EdgeInsets.fromLTRB(20, 18, 20, 28),
      decoration: const BoxDecoration(
        color: SokoniColors.surface,
        borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
        boxShadow: [
          BoxShadow(
            color: Color(0x0D000000),
            blurRadius: 30,
            offset: Offset(0, -10),
          ),
        ],
      ),
      child: GridView.count(
        crossAxisCount: 3,
        childAspectRatio: 2.2,
        physics: const NeverScrollableScrollPhysics(),
        children: [
          for (final key in keys)
            InkWell(
              onTap: key == '.' ? null : () => onPress(key),
              child: Center(
                child: key == 'back'
                    ? const Icon(
                        LucideIcons.delete,
                        size: 24,
                        color: SokoniColors.ink,
                      )
                    : Text(
                        key,
                        style: SokoniText.body(
                          size: 24,
                          weight: FontWeight.w500,
                          color: key == '.'
                              ? SokoniColors.muted
                              : SokoniColors.ink,
                        ),
                      ),
              ),
            ),
        ],
      ),
    );
  }
}
