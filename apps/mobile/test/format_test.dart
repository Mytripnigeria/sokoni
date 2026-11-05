import 'package:flutter_test/flutter_test.dart';

import 'package:sokoni_mobile/shared/format.dart';

void main() {
  test('formats naira with thousands separators', () {
    expect(formatNaira(1850000), '₦1,850,000');
    expect(formatNaira(4500), '₦4,500');
    expect(formatNaira(999), '₦999');
    expect(formatNaira(0), '₦0');
  });
}
