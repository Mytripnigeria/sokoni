// Shapes of the Shipbubble responses this service reads. Only the fields we use are listed.
// Source: docs.shipbubble.com (address validate, fetch_rates, labels, labels/list).

export interface ShipbubbleEnvelope<T> {
  status: 'success' | 'failed';
  message: string;
  data?: T;
  errors?: unknown;
}

export interface ShipbubbleAddressRequest {
  name: string;
  email: string;
  phone: string;
  address: string;
}

export interface ShipbubbleAddress {
  address_code: number;
  formatted_address: string;
}

export interface ShipbubbleRateRequest {
  sender_address_code: number;
  /** Shipbubble spells this field "reciever". */
  reciever_address_code: number;
  /** yyyy-mm-dd */
  pickup_date: string;
  category_id: number;
  package_items: {
    name: string;
    description: string;
    /** kilograms */
    unit_weight: number;
    unit_amount: number;
    quantity: number;
  }[];
  /** centimetres */
  package_dimension: { length: number; width: number; height: number };
}

export interface ShipbubbleCourierRate {
  courier_id: string;
  courier_name: string;
  service_code: string;
  service_type: 'pickup' | 'dropoff';
  /** Charged from the Shipbubble wallet. */
  total: number;
  /** Shown to the customer as the shipping cost. Equals `total` except for connected courier accounts. */
  rate_card_amount?: number;
  currency: string;
  delivery_eta: string | null;
}

export interface ShipbubbleRatesData {
  request_token: string;
  couriers: ShipbubbleCourierRate[];
}

export interface ShipbubbleLabelRequest {
  request_token: string;
  service_code: string;
  courier_id: string;
}

export interface ShipbubbleLabelData {
  order_id: string;
  status: string;
  payment: { shipping_fee: number; currency: string };
  tracking_url?: string | null;
  date?: string;
}

interface ShipbubbleParty {
  name: string;
  phone: string;
  email: string;
  address: string;
}

export interface ShipbubbleShipment {
  order_id: string;
  status: string;
  tracking_url: string | null;
  date: string;
  courier: {
    name: string | null;
    email: string | null;
    phone: string | null;
    tracking_code: string | null;
  } | null;
  ship_from: ShipbubbleParty;
  ship_to: ShipbubbleParty;
  package_status: { status: string; datetime: string }[];
  events: { location: string | null; message: string; captured: string }[];
  waybill_document: string | null;
}

export interface ShipbubbleShipmentsData {
  results: ShipbubbleShipment[];
}
