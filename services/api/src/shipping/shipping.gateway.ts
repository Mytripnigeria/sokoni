import type {
  ShipbubbleAddress,
  ShipbubbleAddressRequest,
  ShipbubbleLabelData,
  ShipbubbleLabelRequest,
  ShipbubbleRateRequest,
  ShipbubbleRatesData,
  ShipbubbleShipment,
} from './shipbubble.types.js';

/** The calls the shipping service makes to a courier aggregator. Shipbubble is the real one; a fake covers DEV_MOCKS. */
export abstract class ShippingGateway {
  abstract validateAddress(body: ShipbubbleAddressRequest): Promise<ShipbubbleAddress>;
  abstract fetchRates(body: ShipbubbleRateRequest): Promise<ShipbubbleRatesData>;
  abstract createLabel(body: ShipbubbleLabelRequest): Promise<ShipbubbleLabelData>;
  abstract cancelLabel(orderId: string): Promise<void>;
  abstract getShipments(orderIds: string[]): Promise<ShipbubbleShipment[]>;
}
