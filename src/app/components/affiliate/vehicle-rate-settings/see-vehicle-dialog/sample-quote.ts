import { SampleTrip } from './sample-trip.service';

/** Payload of quote/vehicle-listing for a sample trip. Prices depend on the trip's distance. */
export function sampleQuotePayload(vehicleTypeId: number, trip: SampleTrip, userId: number | null) {
	const { pickup, airport, route } = trip;
	const airportName = airportLabel(trip);

	return {
		service_type: 'one_way',
		booking_hour: '2',
		pickup_type: 'city',
		dropoff_type: 'airport',
		pickup_date: '2026-12-24',
		pickup_time: '16:15:00',
		pickup_airport: null,
		pickup_airport_name: '',
		pickup_airport_lat: null,
		pickup_airport_long: null,
		pickup_address: pickup.address,
		pickup_address_lat: pickup.latitude,
		pickup_address_long: pickup.longitude,
		dropoff_airport: airport.id,
		dropoff_airport_name: airportName,
		dropoff_airport_lat: airport.lat,
		dropoff_airport_long: airport.long,
		dropoff_address: airportName,
		dropoff_address_lat: airport.lat,
		dropoff_address_long: airport.long,
		// The trip is one way; the API still expects the return fields.
		return_pickup_date: '2026-12-09',
		return_pickup_time: '12:00 pm',
		return_pickup_type: 'airport',
		return_dropoff_type: 'city',
		return_pickup_airport: airport.id,
		return_pickup_airport_name: airportName,
		return_pickup_airport_lat: airport.lat,
		return_pickup_airport_long: airport.long,
		return_pickup_address: airportName,
		return_pickup_address_lat: airport.lat,
		return_pickup_address_long: airport.long,
		return_dropoff_airport: '',
		return_dropoff_airport_name: '',
		return_dropoff_airport_lat: '',
		return_dropoff_airport_long: '',
		return_dropoff_address: pickup.address,
		return_dropoff_address_lat: pickup.latitude,
		return_dropoff_address_long: pickup.longitude,
		no_of_passenger: 1,
		no_of_luggage: 0,
		return_no_of_passenger: 1,
		return_no_of_luggage: 0,
		location_info: [route],
		other_details: {
			dropoff_airport_name: airportName,
			return_pickup_airport_name: airportName
		},
		extra_stops: [],
		return_extra_stops: [],
		amenities: [],
		chargedAmenities: [],
		filters: { 'vehicle-type': [vehicleTypeId] },
		user_id: userId,
		selected_amenities: []
	};
}

export function airportLabel({ airport }: SampleTrip): string {
	return [`${airport.name.trim()} (${airport.code})`, airport.city, airport.country].filter(Boolean).join(', ');
}
