import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:go_router/go_router.dart';
import 'package:provider/provider.dart';

import '../../app/theme.dart';
import '../../core/api_context.dart';
import '../../core/async_view.dart';
import '../../core/session.dart';
import '../../data/models.dart';
import '../../shared/format.dart';
import '../../shared/widgets.dart';

/// Account hub, as in the design: profile, the Safe Pay wallet, and the list of account links.
class AccountScreen extends StatelessWidget {
  const AccountScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final session = context.watch<SessionController>();
    final me = session.me;
    return SafeArea(
      bottom: false,
      child: Padding(
        padding: const EdgeInsets.fromLTRB(20, 56, 20, 0),
        child: AsyncView<Wallet>(
          load: () => context.api.wallet(),
          builder: (context, wallet, _) => ListView(
            padding: const EdgeInsets.only(bottom: 110),
            children: [
              Text('Account', style: SokoniText.title(size: 28)),
              const SizedBox(height: 12),
              SokoniCard(
                padding: const EdgeInsets.symmetric(
                  horizontal: 16,
                  vertical: 14,
                ),
                radius: 22,
                child: Row(
                  children: [
                    InitialsAvatar(
                      initials: _initials(me?.displayName ?? '?'),
                      size: 52,
                    ),
                    const SizedBox(width: 14),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            me?.displayName ?? 'Signed out',
                            style: SokoniText.h3(),
                          ),
                          Text(
                            me?.hasPhone == true
                                ? me!.phone!
                                : 'Add a phone number to buy and sell',
                            style: SokoniText.small(),
                          ),
                        ],
                      ),
                    ),
                    GestureDetector(
                      onTap: () => context.push('/profile/edit'),
                      child: Text('Edit', style: SokoniText.link()),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 12),
              Container(
                padding: const EdgeInsets.all(18),
                decoration: BoxDecoration(
                  color: SokoniColors.forest,
                  borderRadius: BorderRadius.circular(22),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'SAFE PAY WALLET',
                      style: SokoniText.body(
                        size: 12,
                        color: SokoniColors.lime,
                        weight: FontWeight.w600,
                      ).copyWith(letterSpacing: 0.96),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      formatKobo(wallet.availableKobo),
                      style: SokoniText.body(
                        size: 30,
                        color: SokoniColors.surface,
                        weight: FontWeight.w600,
                      ),
                    ),
                    Text(
                      'Available to withdraw',
                      style: SokoniText.small(color: const Color(0xFFC9D6CF)),
                    ),
                    const SizedBox(height: 14),
                    Container(
                      padding: const EdgeInsets.only(top: 12),
                      decoration: const BoxDecoration(
                        border: Border(
                          top: BorderSide(color: Color(0x2EFFFFFF)),
                        ),
                      ),
                      child: Row(
                        children: [
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  'In Safe Pay',
                                  style: SokoniText.small(
                                    color: const Color(0xFFC9D6CF),
                                  ).copyWith(fontSize: 12),
                                ),
                                Text(
                                  formatKobo(wallet.heldKobo),
                                  style: SokoniText.body(
                                    size: 14,
                                    color: SokoniColors.surface,
                                    weight: FontWeight.w600,
                                  ),
                                ),
                              ],
                            ),
                          ),
                          GestureDetector(
                            onTap: () => context.push('/withdraw'),
                            child: Container(
                              height: 40,
                              padding: const EdgeInsets.symmetric(
                                horizontal: 18,
                              ),
                              alignment: Alignment.center,
                              decoration: BoxDecoration(
                                color: SokoniColors.lime,
                                borderRadius: BorderRadius.circular(999),
                              ),
                              child: Text(
                                'Withdraw',
                                style: SokoniText.body(
                                  size: 14,
                                  color: SokoniColors.forest,
                                  weight: FontWeight.w600,
                                ),
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 12),
              SokoniCard(
                padding: const EdgeInsets.symmetric(horizontal: 16),
                radius: 22,
                child: Column(
                  children: [
                    _MenuRow(
                      icon: LucideIcons.receipt,
                      label: 'My orders',
                      onTap: () => context.push('/account/orders'),
                    ),
                    _MenuRow(
                      icon: LucideIcons.mapPin,
                      label: 'Addresses',
                      onTap: () => context.push('/addresses'),
                    ),
                    _MenuRow(
                      icon: LucideIcons.heart,
                      label: 'Favourites',
                      onTap: () => context.push('/favourites'),
                    ),
                    _MenuRow(
                      icon: LucideIcons.landmark,
                      label: 'Payout accounts',
                      onTap: () => context.push('/payouts'),
                    ),
                    _MenuRow(
                      icon: LucideIcons.bell,
                      label: 'Notifications',
                      onTap: () => context.push('/account/notifications'),
                    ),
                    _MenuRow(
                      icon: LucideIcons.helpCircle,
                      label: 'Help and support',
                      onTap: () => context.push('/help'),
                    ),
                    _MenuRow(
                      icon: LucideIcons.logOut,
                      label: 'Log out',
                      danger: true,
                      last: true,
                      onTap: () async {
                        await session.signOut();
                        if (context.mounted) context.go('/auth');
                      },
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  static String _initials(String name) {
    final parts = name
        .trim()
        .split(RegExp(r'\s+'))
        .where((p) => p.isNotEmpty)
        .toList();
    if (parts.isEmpty) return '?';
    return (parts.first[0] + (parts.length > 1 ? parts.last[0] : ''))
        .toUpperCase();
  }
}

/// Menu row from the design: 36px mint tile, label, chevron, 1px divider between rows.
class _MenuRow extends StatelessWidget {
  const _MenuRow({
    required this.icon,
    required this.label,
    required this.onTap,
    this.danger = false,
    this.last = false,
  });

  final IconData icon;
  final String label;
  final VoidCallback onTap;
  final bool danger;
  final bool last;

  @override
  Widget build(BuildContext context) {
    final color = danger ? SokoniColors.danger : SokoniColors.ink;
    return InkWell(
      onTap: onTap,
      child: Container(
        height: 58,
        decoration: BoxDecoration(
          border: last
              ? null
              : const Border(bottom: BorderSide(color: SokoniColors.line)),
        ),
        child: Row(
          children: [
            Container(
              width: 36,
              height: 36,
              decoration: BoxDecoration(
                color: danger ? SokoniColors.dangerSoft : SokoniColors.mint,
                borderRadius: BorderRadius.circular(12),
              ),
              child: Icon(
                icon,
                size: 20,
                color: danger ? SokoniColors.danger : SokoniColors.moss,
              ),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Text(
                label,
                style: SokoniText.body(size: 15, color: color),
              ),
            ),
            if (!danger)
              const Icon(
                LucideIcons.chevronRight,
                size: 20,
                color: Color(0xFF8A908B),
              ),
          ],
        ),
      ),
    );
  }
}
