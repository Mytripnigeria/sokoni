import 'dart:convert';
import 'dart:typed_data';

import 'package:http/http.dart' as http;

/// A request the API refused or could not complete. [message] is safe to show to the user.
class ApiException implements Exception {
  const ApiException(this.statusCode, this.message);

  final int statusCode;
  final String message;

  bool get isUnauthorized => statusCode == 401;

  @override
  String toString() => message;
}

/// Thin JSON client for the Sokoni API. Adds the session token and turns error bodies into [ApiException].
class ApiClient {
  ApiClient({
    required this.baseUrl,
    required this.tokenProvider,
    this.onUnauthorized,
    http.Client? httpClient,
  }) : _http = httpClient ?? http.Client();

  final String baseUrl;
  final String? Function() tokenProvider;
  final void Function()? onUnauthorized;
  final http.Client _http;

  Future<Object?> get(String path, {Map<String, String>? query}) =>
      _send('GET', path, query: query);

  Future<Object?> post(String path, {Object? body}) =>
      _send('POST', path, body: body);

  Future<Object?> patch(String path, {Object? body}) =>
      _send('PATCH', path, body: body);

  Future<Object?> put(String path, {Object? body}) =>
      _send('PUT', path, body: body);

  Future<Object?> delete(String path) => _send('DELETE', path);

  /// Uploads one file as multipart form data under the `file` field.
  Future<Object?> uploadFile(
    String path, {
    required Uint8List bytes,
    required String filename,
  }) async {
    final request = http.MultipartRequest('POST', _uri(path))
      ..headers.addAll(_headers(json: false))
      ..files.add(
        http.MultipartFile.fromBytes('file', bytes, filename: filename),
      );
    return _finish(await _http.send(request).then(http.Response.fromStream));
  }

  Future<Object?> _send(
    String method,
    String path, {
    Map<String, String>? query,
    Object? body,
  }) async {
    final request = http.Request(method, _uri(path, query: query))
      ..headers.addAll(_headers(json: body != null));
    if (body != null) request.body = jsonEncode(body);
    return _finish(await _http.send(request).then(http.Response.fromStream));
  }

  Uri _uri(String path, {Map<String, String>? query}) {
    final base = Uri.parse(baseUrl);
    return base.replace(
      path: '${base.path}$path'.replaceAll('//', '/'),
      queryParameters: query,
    );
  }

  Map<String, String> _headers({required bool json}) {
    final token = tokenProvider();
    return {
      'Accept': 'application/json',
      if (json) 'Content-Type': 'application/json',
      if (token != null) 'Authorization': 'Bearer $token',
    };
  }

  Object? _finish(http.Response response) {
    if (response.statusCode == 204) return null;
    final body = response.body.isEmpty
        ? null
        : jsonDecode(utf8.decode(response.bodyBytes));
    if (response.statusCode >= 200 && response.statusCode < 300) return body;

    if (response.statusCode == 401) onUnauthorized?.call();
    throw ApiException(
      response.statusCode,
      _messageFrom(body, response.statusCode),
    );
  }

  /// Nest sends `message` as a string, or a list of strings when validation fails.
  String _messageFrom(Object? body, int status) {
    if (body is Map<String, Object?>) {
      final message = body['message'];
      if (message is String) return message;
      if (message is List) return message.join('\n');
    }
    if (status == 0 || status >= 500) {
      return 'Something went wrong on our side. Try again.';
    }
    return 'Request failed ($status)';
  }
}
