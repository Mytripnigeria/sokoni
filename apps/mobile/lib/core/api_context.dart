import 'package:flutter/widgets.dart';
import 'package:provider/provider.dart';

import '../data/sokoni_api.dart';
import 'session.dart';

/// `context.api` gives the shared API client from the session. Use it inside build callbacks and handlers.
extension SokoniContext on BuildContext {
  SokoniApi get api => read<SessionController>().api;
  SessionController get session => read<SessionController>();
}
