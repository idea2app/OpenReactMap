import { HTTPClient } from 'koajax';
import { LatLngTuple } from 'leaflet';
import { computed, observable } from 'mobx';
import { latest, latestScope, waitFor } from 'mobx-restful';
import { buildURLData } from 'web-utility';

export type CoordinateValue = `${number}.${number}`;

export interface Location {
    place_id: number;
    osm_id: number;
    osm_type: 'relation';
    boundingbox: [
        CoordinateValue,
        CoordinateValue,
        CoordinateValue,
        CoordinateValue
    ];
    lat: CoordinateValue;
    lon: CoordinateValue;
    display_name: string;
    licence: string;
}

export interface PossibleLocation extends Location {
    type: 'administrative';
    class: 'boundary';
    icon: number;
    importance: number;
}

export type Address = Record<
    'ISO3166-2-lvl4' | 'country_code' | 'country',
    string
> &
    Partial<
        Record<
            | 'state'
            | 'state_district'
            | 'town'
            | 'village'
            | 'road'
            | 'neighbourhood'
            | 'building'
            | 'house_number'
            | 'amenity'
            | 'postcode',
            string
        >
    >;
export interface AddressLocation extends Location {
    address: Address;
}

export class OpenReactMapModel {
    nominatimClient = new HTTPClient({
        baseURI: 'https://nominatim.openstreetmap.org',
        responseType: 'json'
    });

    @observable
    accessor currentLocation: LatLngTuple | undefined;

    @observable
    accessor searchList: PossibleLocation[] = [];

    @observable
    accessor reversedAddress: AddressLocation | undefined;

    @observable
    accessor selectedPosition: LatLngTuple | undefined;

    selectedAddress?: string;

    private addressScope = latestScope();

    @computed
    get reversedAddressText() {
        return (
            this.reversedAddress &&
            OpenReactMapModel.addressTextOf(this.reversedAddress)
        );
    }

    /**
     * @see {@link https://developer.mozilla.org/en-US/docs/Web/API/Geolocation/getCurrentPosition}
     */
    async locate() {
        const {
            coords: { latitude, longitude }
        } = await new Promise<GeolocationPosition>((resolve, reject) =>
            navigator.geolocation.getCurrentPosition(resolve, reject, {
                enableHighAccuracy: true
            })
        );
        return (this.currentLocation = [latitude, longitude]);
    }

    /**
     * @see https://nominatim.org/release-docs/develop/api/Search/
     */
    search = latest(function* (this: OpenReactMapModel, address: string) {
        if (address === this.selectedAddress) return this.searchList;

        this.addressScope.cancel();
        this.selectedPosition = undefined;
        this.selectedAddress = undefined;

        const { body } = yield* waitFor(
            this.nominatimClient.get<PossibleLocation[]>(
                `search?${new URLSearchParams({ q: address, format: 'json' })}`
            )
        );
        if (!Array.isArray(body))
            throw new Error('Nominatim search returned an invalid response.');

        return (this.searchList = body);
    });

    /**
     * @see https://nominatim.org/release-docs/develop/api/Reverse/
     */
    reverse = this.addressScope.wrap(function* (
        this: OpenReactMapModel,
        lat: number,
        lon: number
    ) {
        const { body } = yield* waitFor(
            this.nominatimClient.get<AddressLocation | { error: string }>(
                `reverse?${buildURLData({ lat, lon, format: 'json' })}`
            )
        );

        if (
            !body ||
            typeof body !== 'object' ||
            !('address' in body) ||
            !body.address ||
            typeof body.address !== 'object' ||
            typeof body.display_name !== 'string'
        )
            throw new Error(
                `Nominatim reverse geocoding returned no address: ${JSON.stringify(body)}`
            );
        return (this.reversedAddress = body);
    });

    selectAddress = this.addressScope.wrap(function* (
        this: OpenReactMapModel,
        lat: number,
        lon: number
    ) {
        this.search.cancel();
        this.selectedPosition = [lat, lon];

        const location = yield* waitFor(this.reverse(lat, lon));

        const address =
            OpenReactMapModel.addressTextOf(location, '') ||
            location.display_name;
        this.selectedAddress = address;

        return { title: location.display_name, address };
    });

    static addressTextOf(
        {
            address: {
                country,
                state,
                state_district,
                town,
                village,
                road,
                neighbourhood,
                building,
                house_number,
                amenity
            }
        }: AddressLocation,
        separator = ' '
    ) {
        return [
            country,
            state,
            state_district,
            town,
            village,
            road,
            neighbourhood,
            building,
            house_number,
            amenity
        ]
            .filter(Boolean)
            .join(separator);
    }
}
