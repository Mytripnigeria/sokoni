/// Formats a whole-naira amount as `₦1,850,000`.
///
/// Money is kept in whole naira in the UI layer. The backend stores kobo.
String formatNaira(int amount) {
  final digits = amount.abs().toString();
  final buffer = StringBuffer();
  for (var i = 0; i < digits.length; i++) {
    final remaining = digits.length - i;
    buffer.write(digits[i]);
    if (remaining > 1 && remaining % 3 == 1) {
      buffer.write(',');
    }
  }
  final sign = amount < 0 ? '-' : '';
  return '$sign₦$buffer';
}

/// Formats an amount stored in kobo (1 naira = 100 kobo) for display, such as `₦1,850,000`.
String formatKobo(int kobo) => formatNaira(kobo ~/ 100);

const _months = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

/// Formats a local date and time as `12 Oct, 14:30`.
String formatDate(DateTime at) {
  final time =
      '${at.hour.toString().padLeft(2, '0')}:${at.minute.toString().padLeft(2, '0')}';
  return '${at.day} ${_months[at.month - 1]}, $time';
}
