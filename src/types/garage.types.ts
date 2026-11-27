export enum ParkingType {
  Garage = "GARAGE",
}

export type Currency = "EUR" | "USD";

export type CreateParkingDto = {
  title: string;
  description?: string;
  address: string;
  city: string;
  country: string;
  latitude: number;
  longitude: number;
  pricePerHour: number;
  pricePerDay?: number;
  currency?: Currency;
  maxHeight?: number;
  maxWidth?: number;
  covered?: boolean;
  parkingType: ParkingType;
  coverPhoto?: string;
};

export type ParkingPhoto = {
  id: number;
  imageUrl: string;
  displayOrder: number | null;
  isCover: boolean;
};

export interface Parking {
  id: number;
  ownerId: number;
  title: string;
  description: string;
  address: string;
  city: string;
  country: string;
  latitude: string;
  longitude: string;
  pricePerHour: string;
  pricePerDay: string;
  currency: Currency;
  maxHeight: string;
  maxWidth: string;
  covered: boolean;
  parkingType: ParkingType;
  parkingStatus: string;
  active: boolean;
  availableSince: string | null;
  createdAt: string;
  updatedAt: string;
  photos?: ParkingPhoto[];
}
