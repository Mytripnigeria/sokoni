import 'package:flutter/widgets.dart';
import 'package:go_router/go_router.dart';

import 'api_context.dart';

/// Returns true when a user is signed in. Otherwise opens sign-in and returns to [location] afterwards.
bool ensureSignedIn(BuildContext context, String location) {
  if (context.session.isSignedIn) return true;
  context.push('/auth?next=${Uri.encodeComponent(location)}');
  return false;
}
