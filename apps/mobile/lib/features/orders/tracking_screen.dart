import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:go_router/go_router.dart';

import '../../app/theme.dart';
import '../../core/api_context.dart';
import '../../core/async_view.dart';
import '../../data/models.dart';
import '../../shared/format.dart';
import '../../shared/widgets.dart';

/// Courier progress for one order. Reads courier progress through the API, which also moves the order forward.
class TrackingScreen extends StatefulWidget {
  const TrackingScreen({super.key, required this.orderId});

  final String orderId;

  @override
  State<TrackingScreen> createState() => _TrackingScreenState();
}

class _TrackingScreenState extends State<TrackingScreen> {
  final _reload = ValueNotifier<int>(0);

  @override
  void dispose() {
    _reload.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: SafeArea(
        child: ValueListenableBuilder<int>(
          valueListenable: _reload,
          builder: (context, _, _) => AsyncView<Tracking>(
            key: ValueKey(_reload.value),
            load: () => context.api.tracking(widget.orderId),
            builder: (context, tracking, _) => ListView(
              padding: const EdgeInsets.fromLTRB(20, 12, 20, 24),
              children: [
                Row(
                  children: [
                    IconCircleButton(
                      icon: LucideIcons.arrowLeft,
                      semanticLabel: 'Back',
                      onTap: () => context.canPop()
                          ? context.pop()
                          : context.go('/deal/${widget.orderId}'),
                    ),
                    const SizedBox(width: 14),
                    const Expanded(child: PageTitle('Tracking', size: 24)),
                    IconCircleButton(
                      icon: LucideIcons.refreshCw,
                      semanticLabel: 'Refresh tracking',
                      onTap: () => _reload.value++,
                    ),
                  ],
                ),
                const SizedBox(height: 18),
                SokoniCard(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        _courierStatus(tracking.status),
                        style: const TextStyle(
                          fontSize: 18,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                      if (tracking.trackingCode != null) ...[
                        const SizedBox(height: 6),
                        Text(
                          'Tracking code ${tracking.trackingCode}',
                          style: const TextStyle(
                            fontSize: 13,
                            color: SokoniColors.muted,
                          ),
                        ),
                      ],
                    ],
                  ),
                ),
                const SizedBox(height: 18),
                const Text(
                  'Courier updates',
                  style: TextStyle(fontWeight: FontWeight.w600),
                ),
                const SizedBox(height: 10),
                if (tracking.events.isEmpty)
                  const Text(
                    'No updates from the courier yet.',
                    style: TextStyle(color: SokoniColors.muted),
                  )
                else
                  for (final event in tracking.events.reversed)
                    Padding(
                      padding: const EdgeInsets.only(bottom: 14),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            event.message,
                            style: const TextStyle(fontSize: 14, height: 1.4),
                          ),
                          const SizedBox(height: 2),
                          Text(
                            [
                              if (event.location != null) event.location!,
                              if (event.at != null) _when(event.at!),
                            ].join(' · '),
                            style: const TextStyle(
                              fontSize: 12,
                              color: SokoniColors.muted,
                            ),
                          ),
                        ],
                      ),
                    ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  static String _courierStatus(String status) => switch (status) {
    'pending' => 'Courier has your parcel details',
    'picked-up' || 'in-transit' => 'On its way',
    'out-for-delivery' => 'Out for delivery',
    'delivered' => 'Delivered',
    'failed' => 'Delivery failed',
    _ => status.replaceAll('-', ' '),
  };

  static String _when(DateTime at) => formatDate(at);
}
