export type PriceRow = {
  bookingCustomFields: string[]; id: string; name: string; source: string; code: string; bookingPrice: string | null; updatedAt: string | null;
};
export const endpoint = "/api/master-setting/booking-prices";
export const queryKey = ["booking-prices"];

export const list = "/dashboard/master-setting/booking-prices";
