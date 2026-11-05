import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:go_router/go_router.dart';

import '../../app/theme.dart';
import '../../core/api_context.dart';
import '../../core/async_view.dart';
import '../../data/models.dart';
import '../../shared/widgets.dart';

/// Messages, as in the design: a search field over the conversation list.
class MessagesScreen extends StatelessWidget {
  const MessagesScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return SafeArea(
      bottom: false,
      child: Padding(
        padding: const EdgeInsets.fromLTRB(20, 56, 20, 0),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text('Messages', style: SokoniText.h2(size: 28)),
            const SizedBox(height: 16),
            Container(
              height: 48,
              padding: const EdgeInsets.symmetric(horizontal: 16),
              decoration: BoxDecoration(
                color: SokoniColors.surface,
                borderRadius: BorderRadius.circular(999),
              ),
              child: Row(
                children: [
                  const Icon(
                    LucideIcons.search,
                    size: 22,
                    color: SokoniColors.ink,
                  ),
                  const SizedBox(width: 10),
                  Text(
                    'Search conversations',
                    style: SokoniText.body(size: 15, color: SokoniColors.muted),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 12),
            Expanded(
              child: AsyncView<List<Conversation>>(
                load: () => context.api.conversations(),
                empty: (context) => Center(
                  child: Text(
                    'No conversations yet. Message a seller from any listing to start one.',
                    textAlign: TextAlign.center,
                    style: SokoniText.small(),
                  ),
                ),
                builder: (context, conversations, _) => ListView.builder(
                  padding: const EdgeInsets.only(bottom: 110),
                  itemCount: conversations.length,
                  itemBuilder: (context, i) => _ConversationRow(
                    conversation: conversations[i],
                    last: i == conversations.length - 1,
                    onTap: () =>
                        context.push('/conversation/${conversations[i].id}'),
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _ConversationRow extends StatelessWidget {
  const _ConversationRow({
    required this.conversation,
    required this.last,
    required this.onTap,
  });

  final Conversation conversation;
  final bool last;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final preview = conversation.lastMessage == null
        ? conversation.listingTitle
        : '${conversation.listingTitle} · ${conversation.lastMessage}';
    return InkWell(
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.symmetric(vertical: 14),
        decoration: BoxDecoration(
          border: last
              ? null
              : const Border(bottom: BorderSide(color: SokoniColors.line)),
        ),
        child: Row(
          children: [
            InitialsAvatar(
              initials: conversation.counterpartyInitials,
              size: 50,
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Expanded(
                        child: Text(
                          conversation.counterpartyName,
                          style: SokoniText.body(
                            size: 15,
                            weight: FontWeight.w600,
                          ),
                        ),
                      ),
                      if (conversation.updatedAt != null)
                        Text(
                          _when(conversation.updatedAt!),
                          style: SokoniText.small(),
                        ),
                    ],
                  ),
                  const SizedBox(height: 3),
                  Text(
                    preview,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: SokoniText.small(),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  static String _when(DateTime at) {
    final diff = DateTime.now().difference(at);
    if (diff.inMinutes < 60) {
      return '${diff.inMinutes < 1 ? 1 : diff.inMinutes}m';
    }
    if (diff.inHours < 24) return '${diff.inHours}h';
    if (diff.inDays < 7) {
      return const [
        'Mon',
        'Tue',
        'Wed',
        'Thu',
        'Fri',
        'Sat',
        'Sun',
      ][at.weekday - 1];
    }
    return '${at.day}/${at.month}';
  }
}
