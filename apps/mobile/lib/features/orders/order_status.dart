import '../../app/theme.dart';
import 'package:flutter/material.dart';

/// Plain-language status for an order, as the buyer or seller reads it.
String orderStatusLabel(String status, {required bool isBuyer}) =>
    switch (status) {
      'PENDING_PAYMENT' =>
        isBuyer ? 'Waiting for your payment' : 'Waiting for payment',
      'PAID' || 'AWAITING_SHIPMENT' =>
        isBuyer
            ? 'Paid · seller is sending it'
            : 'Paid · send it to the courier',
      'LABEL_CREATED' => 'Courier booked',
      'IN_TRANSIT' => 'In transit',
      'OUT_FOR_DELIVERY' => 'Out for delivery',
      'DELIVERED' =>
        isBuyer
            ? 'Delivered · confirm you have it'
            : 'Delivered · waiting for the buyer',
      'DELIVERY_FAILED' => 'Delivery failed',
      'COMPLETED' => 'Completed',
      'CANCELLED' => 'Cancelled',
      'REFUNDED' => 'Refunded',
      'DISPUTED' => 'In dispute',
      _ => status,
    };

/// Colours for the status pill: green for done, amber for needs attention, grey for the rest.
({Color background, Color foreground}) orderStatusColours(String status) =>
    switch (status) {
      'COMPLETED' => (
        background: SokoniColors.limeMid,
        foreground: SokoniColors.forest,
      ),
      'DELIVERY_FAILED' || 'DISPUTED' || 'CANCELLED' || 'REFUNDED' => (
        background: SokoniColors.dangerSoft,
        foreground: SokoniColors.danger,
      ),
      'DELIVERED' || 'PENDING_PAYMENT' => (
        background: SokoniColors.warnBackground,
        foreground: SokoniColors.warnText,
      ),
      _ => (background: SokoniColors.chip, foreground: SokoniColors.body),
    };
