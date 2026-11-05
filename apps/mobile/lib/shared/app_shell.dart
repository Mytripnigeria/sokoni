import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:go_router/go_router.dart';

import '../app/theme.dart';

/// Bottom navigation shared by the four tabs. The raised centre button opens the sell flow, as in the design.
class AppShell extends StatelessWidget {
  const AppShell({super.key, required this.navigationShell});

  final StatefulNavigationShell navigationShell;

  void _goToBranch(int branch) {
    navigationShell.goBranch(
      branch,
      initialLocation: branch == navigationShell.currentIndex,
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: navigationShell,
      bottomNavigationBar: _TabBar(
        current: navigationShell.currentIndex,
        onSelect: _goToBranch,
        onSell: () => context.push('/sell/photos'),
      ),
    );
  }
}

/// 88px tab bar. Icons are 22px, labels 12px. The sell button is 62px and lifted 18px above the bar.
class _TabBar extends StatelessWidget {
  const _TabBar({
    required this.current,
    required this.onSelect,
    required this.onSell,
  });

  final int current;
  final ValueChanged<int> onSelect;
  final VoidCallback onSell;

  static const _items = [
    (icon: LucideIcons.house, label: 'Home'),
    (icon: LucideIcons.megaphone, label: 'My Adverts'),
    (icon: LucideIcons.messageCircle, label: 'Messages'),
    (icon: LucideIcons.user, label: 'Account'),
  ];

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      height: 88,
      child: Stack(
        clipBehavior: Clip.none,
        children: [
          Positioned.fill(
            child: Container(
              decoration: const BoxDecoration(
                color: SokoniColors.surface,
                border: Border(top: BorderSide(color: SokoniColors.line)),
              ),
              child: Padding(
                padding: const EdgeInsets.only(top: 10),
                child: SafeArea(
                  top: false,
                  child: Row(
                    children: [
                      _tab(0),
                      _tab(1),
                      const Expanded(child: SizedBox()),
                      _tab(2),
                      _tab(3),
                    ],
                  ),
                ),
              ),
            ),
          ),
          Positioned(
            top: -18,
            left: 0,
            right: 0,
            child: Center(
              child: Semantics(
                button: true,
                label: 'Sell an item',
                child: Material(
                  color: SokoniColors.forest,
                  shape: const CircleBorder(),
                  child: InkWell(
                    customBorder: const CircleBorder(),
                    onTap: onSell,
                    child: const SizedBox(
                      width: 62,
                      height: 62,
                      child: Icon(
                        LucideIcons.plus,
                        color: SokoniColors.lime,
                        size: 30,
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _tab(int index) {
    final item = _items[index];
    final on = current == index;
    final color = on ? SokoniColors.moss : SokoniColors.muted;
    return Expanded(
      child: Semantics(
        button: true,
        selected: on,
        label: item.label,
        child: InkWell(
          onTap: () => onSelect(index),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(item.icon, size: 22, color: color),
              const SizedBox(height: 4),
              Text(
                item.label,
                style: SokoniText.body(
                  size: 12,
                  color: color,
                  weight: on ? FontWeight.w600 : FontWeight.w400,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
