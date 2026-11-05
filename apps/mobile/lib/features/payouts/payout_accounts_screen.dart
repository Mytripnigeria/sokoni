import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:go_router/go_router.dart';

import '../../app/theme.dart';
import '../../core/api_client.dart';
import '../../core/api_context.dart';
import '../../core/async_view.dart';
import '../../data/models.dart';
import '../../shared/widgets.dart';

/// Payout accounts, as in the design: the saved bank accounts with an add button.
class PayoutAccountsScreen extends StatefulWidget {
  const PayoutAccountsScreen({super.key});

  @override
  State<PayoutAccountsScreen> createState() => _PayoutAccountsScreenState();
}

class _PayoutAccountsScreenState extends State<PayoutAccountsScreen> {
  final _reload = ValueNotifier<int>(0);

  @override
  void dispose() {
    _reload.dispose();
    super.dispose();
  }

  Future<void> _remove(BankAccount account) async {
    try {
      await context.api.removeBankAccount(account.id);
      _reload.value++;
    } on ApiException catch (error) {
      if (mounted) {
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(SnackBar(content: Text(error.message)));
      }
    }
  }

  @override
  Widget build(BuildContext context) {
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
                  Text('Payout accounts', style: SokoniText.title(size: 24)),
                ],
              ),
              const SizedBox(height: 16),
              Container(
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  color: SokoniColors.mint,
                  borderRadius: BorderRadius.circular(20),
                ),
                child: Text(
                  'Withdrawals go to the bank account you choose at withdrawal. Account numbers are encrypted.',
                  style: SokoniText.small(
                    color: SokoniColors.forest,
                  ).copyWith(height: 1.45),
                ),
              ),
              const SizedBox(height: 16),
              Expanded(
                child: ValueListenableBuilder<int>(
                  valueListenable: _reload,
                  builder: (context, _, _) => AsyncView<List<BankAccount>>(
                    key: ValueKey(_reload.value),
                    load: () => context.api.bankAccounts(),
                    empty: (context) => Center(
                      child: Text(
                        'No bank accounts yet.',
                        style: SokoniText.small(),
                      ),
                    ),
                    builder: (context, accounts, _) => ListView(
                      padding: const EdgeInsets.only(bottom: 16),
                      children: [
                        for (final account in accounts) ...[
                          SokoniCard(
                            padding: const EdgeInsets.all(16),
                            radius: 22,
                            child: Column(
                              children: [
                                Row(
                                  children: [
                                    _BankTile(name: account.bankName),
                                    const SizedBox(width: 12),
                                    Expanded(
                                      child: Column(
                                        crossAxisAlignment:
                                            CrossAxisAlignment.start,
                                        children: [
                                          Text(
                                            account.bankName,
                                            style: SokoniText.h3(),
                                          ),
                                          Text(
                                            '•••• ${account.accountLast4} · ${account.accountName}',
                                            style: SokoniText.small(),
                                          ),
                                        ],
                                      ),
                                    ),
                                  ],
                                ),
                                const Padding(
                                  padding: EdgeInsets.symmetric(vertical: 12),
                                  child: Divider(
                                    height: 1,
                                    color: SokoniColors.line,
                                  ),
                                ),
                                Align(
                                  alignment: Alignment.centerRight,
                                  child: GestureDetector(
                                    onTap: () => _remove(account),
                                    child: Text(
                                      'Remove',
                                      style: SokoniText.link().copyWith(
                                        color: SokoniColors.danger,
                                      ),
                                    ),
                                  ),
                                ),
                              ],
                            ),
                          ),
                          const SizedBox(height: 12),
                        ],
                      ],
                    ),
                  ),
                ),
              ),
              Padding(
                padding: const EdgeInsets.only(bottom: 40),
                child: PrimaryButton(
                  label: '+  Add bank account',
                  onPressed: () async {
                    final added = await context.push<bool>('/payouts/add');
                    if (added == true) _reload.value++;
                  },
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// Two-letter bank tile from the design: forest for the first account, mint for the rest.
class _BankTile extends StatelessWidget {
  const _BankTile({required this.name});

  final String name;

  @override
  Widget build(BuildContext context) {
    final parts = name
        .split(RegExp(r'\s+'))
        .where((p) => p.isNotEmpty)
        .toList();
    final code = parts.length > 1
        ? '${parts[0][0]}${parts[1][0]}'.toUpperCase()
        : name.substring(0, name.length < 2 ? name.length : 2).toUpperCase();
    return Container(
      width: 44,
      height: 44,
      alignment: Alignment.center,
      decoration: BoxDecoration(
        color: SokoniColors.forest,
        borderRadius: BorderRadius.circular(14),
      ),
      child: Text(
        code,
        style: SokoniText.body(
          size: 14,
          color: SokoniColors.lime,
          weight: FontWeight.w700,
        ),
      ),
    );
  }
}
