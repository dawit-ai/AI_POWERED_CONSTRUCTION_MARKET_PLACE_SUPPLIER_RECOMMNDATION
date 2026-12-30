export interface AddressSnapshotSource {
  recipientName: string;
  phone: string;
  addressDescription: string;
  latitude: string | number;
  longitude: string | number;
}

export interface AddressSnapshot {
  recipientName: string;
  phone: string;
  addressDescription: string;
  latitude: number;
  longitude: number;
}

export function createAddressSnapshot(address: AddressSnapshotSource): AddressSnapshot {
  return {
    recipientName: address.recipientName,
    phone: address.phone,
    addressDescription: address.addressDescription,
    latitude: Number(address.latitude),
    longitude: Number(address.longitude),
  };
}
