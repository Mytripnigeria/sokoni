import 'dart:async';

import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:go_router/go_router.dart';

import '../../app/theme.dart';
import '../../core/api_client.dart';
import '../../core/api_context.dart';
import '../../data/design_samples.dart';
import '../../shared/format.dart';
import '../../data/models.dart';
import '../../shared/widgets.dart';

/// One conversation, as in the design: header with the seller, the listing card, and bubbles with send times.
class ChatScreen extends StatefulWidget {
  const ChatScreen({super.key, required this.conversationId});

  final String conversationId;

  @override
  State<ChatScreen> createState() => _ChatScreenState();
}

class _ChatScreenState extends State<ChatScreen> {
  final _input = TextEditingController();
  final _scroll = ScrollController();
  Timer? _poll;
  List<ChatMessage> _messages = const [];
  Conversation? _conversation;
  String? _error;
  bool _sending = false;
  bool _loaded = false;

  @override
  void initState() {
    super.initState();
    _load();
    _poll = Timer.periodic(
      const Duration(seconds: 5),
      (_) => _refreshMessages(),
    );
  }

  @override
  void dispose() {
    _poll?.cancel();
    _input.dispose();
    _scroll.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    try {
      final api = context.api;
      final conversations = await api.conversations();
      final match = conversations
          .where((c) => c.id == widget.conversationId)
          .firstOrNull;
      await _refreshMessages(conversation: match);
    } on ApiException catch (error) {
      if (mounted) setState(() => _error = error.message);
    }
  }

  Future<void> _refreshMessages({Conversation? conversation}) async {
    try {
      final messages = await context.api.messages(widget.conversationId);
      if (!mounted) return;
      final grew = messages.length != _messages.length;
      setState(() {
        _messages = messages;
        _conversation = conversation ?? _conversation;
        _loaded = true;
        _error = null;
      });
      if (grew) _scrollToEnd();
    } on ApiException catch (error) {
      if (mounted) setState(() => _error = error.message);
    }
  }

  Future<void> _send() async {
    final text = _input.text.trim();
    if (text.isEmpty || _sending) return;
    setState(() => _sending = true);
    try {
      final sent = await context.api.sendMessage(widget.conversationId, text);
      _input.clear();
      if (mounted) {
        setState(() => _messages = [..._messages, sent]);
        _scrollToEnd();
      }
    } on ApiException catch (error) {
      if (mounted) {
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(SnackBar(content: Text(error.message)));
      }
    } finally {
      if (mounted) setState(() => _sending = false);
    }
  }

  void _scrollToEnd() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (_scroll.hasClients) _scroll.jumpTo(_scroll.position.maxScrollExtent);
    });
  }

  @override
  Widget build(BuildContext context) {
    final conversation = _conversation;
    return Scaffold(
      body: SafeArea(
        bottom: false,
        child: Stack(
          children: [
            Positioned.fill(
              top: 84,
              child: Column(
                children: [
                  if (conversation != null)
                    Container(
                      margin: const EdgeInsets.fromLTRB(20, 4, 20, 0),
                      padding: const EdgeInsets.all(12),
                      decoration: BoxDecoration(
                        color: SokoniColors.surface,
                        borderRadius: BorderRadius.circular(18),
                      ),
                      child: Row(
                        children: [
                          Container(
                            width: 52,
                            height: 52,
                            decoration: BoxDecoration(
                              color: SokoniColors.photo,
                              borderRadius: BorderRadius.circular(12),
                            ),
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  conversation.listingTitle,
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: SokoniText.body(
                                    size: 14,
                                    weight: FontWeight.w600,
                                  ),
                                ),
                                Text(
                                  'Listed on Sokoni',
                                  style: SokoniText.small(),
                                ),
                              ],
                            ),
                          ),
                          OutlinedButton(
                            onPressed: () => context.push(
                              '/listing/${conversation.listingId}',
                            ),
                            style: OutlinedButton.styleFrom(
                              foregroundColor: SokoniColors.moss,
                              side: const BorderSide(color: SokoniColors.moss),
                              shape: const StadiumBorder(),
                              minimumSize: const Size(0, 34),
                            ),
                            child: Text(
                              'See details',
                              style: SokoniText.body(
                                size: 13,
                                color: SokoniColors.moss,
                                weight: FontWeight.w600,
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  Expanded(child: _thread()),
                ],
              ),
            ),
            Positioned(
              left: 0,
              right: 0,
              top: 0,
              child: Padding(
                padding: const EdgeInsets.fromLTRB(20, 12, 20, 0),
                child: Row(
                  children: [
                    IconCircleButton(
                      icon: LucideIcons.chevronLeft,
                      semanticLabel: 'Back',
                      onTap: () => context.canPop()
                          ? context.pop()
                          : context.go('/messages'),
                    ),
                    const SizedBox(width: 12),
                    InitialsAvatar(
                      initials: conversation?.counterpartyInitials ?? '··',
                      size: 44,
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            conversation?.counterpartyName ?? 'Conversation',
                            style: SokoniText.body(
                              size: 16,
                              weight: FontWeight.w600,
                            ),
                          ),
                          Text(
                            'Online',
                            style: SokoniText.small(
                              color: SokoniColors.moss,
                              weight: FontWeight.w600,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ),
            Positioned(
              left: 20,
              right: 20,
              bottom: 108,
              child: Container(
                padding: const EdgeInsets.all(18),
                decoration: BoxDecoration(
                  color: SokoniColors.surface,
                  borderRadius: BorderRadius.circular(22),
                  border: Border.all(color: SokoniColors.outline),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      '${conversation?.counterpartyName.split(' ').first ?? 'The seller'} countered your offer. Here is the new offer',
                      style: SokoniText.body(
                        size: 15,
                        color: SokoniColors.body,
                      ).copyWith(height: 1.4),
                    ),
                    const SizedBox(height: 10),
                    Row(
                      crossAxisAlignment: CrossAxisAlignment.baseline,
                      textBaseline: TextBaseline.alphabetic,
                      children: [
                        Expanded(
                          child: Text(
                            formatNaira(sampleCounterOfferNaira),
                            style: SokoniText.body(
                              size: 34,
                              weight: FontWeight.w600,
                            ).copyWith(letterSpacing: -0.68),
                          ),
                        ),
                        Text(
                          sampleCounterOfferExpiry,
                          style: SokoniText.small(),
                        ),
                      ],
                    ),
                    const SizedBox(height: 14),
                    Row(
                      children: [
                        Expanded(
                          child: PrimaryButton(
                            label:
                                'Accept ${formatNaira(sampleCounterOfferNaira)}',
                            labelColor: SokoniColors.lime,
                            onPressed: conversation == null
                                ? null
                                : () => context.push(
                                    '/checkout/${conversation.listingId}',
                                  ),
                          ),
                        ),
                        const SizedBox(width: 10),
                        Expanded(
                          child: GhostButton(
                            label: 'Counter',
                            onPressed: () =>
                                ScaffoldMessenger.of(context).showSnackBar(
                                  const SnackBar(
                                    content: Text(
                                      'Counter-offers are not available yet.',
                                    ),
                                  ),
                                ),
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            ),
            Positioned(
              left: 20,
              right: 20,
              bottom: 30,
              child: Container(
                height: 58,
                padding: const EdgeInsets.only(left: 20, right: 8),
                decoration: BoxDecoration(
                  color: SokoniColors.surface,
                  borderRadius: BorderRadius.circular(999),
                  border: Border.all(color: SokoniColors.outline),
                ),
                child: Row(
                  children: [
                    Expanded(
                      child: TextField(
                        controller: _input,
                        textInputAction: TextInputAction.send,
                        onSubmitted: (_) => _send(),
                        style: SokoniText.body(size: 15),
                        decoration: InputDecoration(
                          border: InputBorder.none,
                          isDense: true,
                          hintText: 'Write here your message',
                          hintStyle: SokoniText.body(
                            size: 15,
                            color: const Color(0xFF7A807C),
                          ),
                        ),
                      ),
                    ),
                    Semantics(
                      button: true,
                      label: 'Send message',
                      child: Material(
                        color: SokoniColors.forest,
                        shape: const CircleBorder(),
                        child: InkWell(
                          customBorder: const CircleBorder(),
                          onTap: _sending ? null : _send,
                          child: const SizedBox(
                            width: 44,
                            height: 44,
                            child: Icon(
                              LucideIcons.arrowUp,
                              color: SokoniColors.lime,
                              size: 22,
                            ),
                          ),
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _thread() {
    if (!_loaded && _error == null) {
      return const Center(
        child: CircularProgressIndicator(color: SokoniColors.moss),
      );
    }
    if (_error != null && _messages.isEmpty) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Text(
            _error!,
            textAlign: TextAlign.center,
            style: SokoniText.small(),
          ),
        ),
      );
    }
    return ListView.builder(
      controller: _scroll,
      padding: const EdgeInsets.fromLTRB(20, 8, 20, 330),
      itemCount: _messages.length,
      itemBuilder: (context, i) {
        final message = _messages[i];
        final time = message.createdAt == null
            ? ''
            : 'Sent at ${_clock(message.createdAt!)}';
        return Padding(
          padding: const EdgeInsets.only(bottom: 12),
          child: Column(
            crossAxisAlignment: message.fromMe
                ? CrossAxisAlignment.end
                : CrossAxisAlignment.start,
            children: [
              _Bubble(text: message.body, fromMe: message.fromMe),
              if (time.isNotEmpty)
                Padding(
                  padding: const EdgeInsets.only(top: 4),
                  child: Text(
                    time,
                    style: SokoniText.small(
                      color: SokoniColors.muted,
                    ).copyWith(fontSize: 12),
                  ),
                ),
            ],
          ),
        );
      },
    );
  }

  static String _clock(DateTime at) {
    final local = at.toLocal();
    final hour12 = local.hour % 12 == 0 ? 12 : local.hour % 12;
    final minute = local.minute.toString().padLeft(2, '0');
    final suffix = local.hour < 12 ? 'AM' : 'PM';
    return '$hour12:$minute $suffix';
  }
}

/// Bubble from the design: forest for the sender with a 6px square corner, white for the other side.
class _Bubble extends StatelessWidget {
  const _Bubble({required this.text, required this.fromMe});

  final String text;
  final bool fromMe;

  @override
  Widget build(BuildContext context) {
    return Container(
      constraints: const BoxConstraints(maxWidth: 260),
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
      decoration: BoxDecoration(
        color: fromMe ? SokoniColors.forest : SokoniColors.surface,
        borderRadius: BorderRadius.only(
          topLeft: const Radius.circular(20),
          topRight: const Radius.circular(20),
          bottomLeft: Radius.circular(fromMe ? 20 : 6),
          bottomRight: Radius.circular(fromMe ? 6 : 20),
        ),
      ),
      child: Text(
        text,
        style: SokoniText.body(
          size: 15,
          color: fromMe ? SokoniColors.surface : SokoniColors.ink,
        ).copyWith(height: 1.4),
      ),
    );
  }
}
