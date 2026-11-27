import { useEffect, useState } from "react";
import * as Location from "expo-location";

type UserLocation = {
  latitude: number;
  longitude: number;
};

export function useUserLocation() {
  const [location, setLocation] = useState<UserLocation | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    const updateLocation = (position: Location.LocationObject) => {
      if (!active) return;
      setLocation({
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
      });
      setError(null);
    };

    const getLocation = async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();

        if (status !== "granted") {
          if (active) setError("Permiso de ubicación denegado");
          return;
        }

        // This does not request a new GPS fix, so it is normally immediate and
        // lets Home render nearby parking while GPS refines the position.
        const lastKnownLocation = await Location.getLastKnownPositionAsync();
        if (lastKnownLocation) updateLocation(lastKnownLocation);

        const currentLocationPromise = Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
        const locationBeforeTimeout = await Promise.race([
          currentLocationPromise,
          new Promise<null>((resolve) => setTimeout(() => resolve(null), 7000)),
        ]);

        if (locationBeforeTimeout) {
          updateLocation(locationBeforeTimeout);
        } else if (active && !lastKnownLocation) {
          // The caller can render a fallback instead of leaving a spinner up
          // indefinitely when no GPS fix is available.
          setError("No se pudo obtener la ubicación a tiempo");
        }

        // A timed out GPS request can still complete later. Apply that more
        // accurate result in the background without blocking the screen.
        void currentLocationPromise.then(updateLocation).catch(() => undefined);
      } catch {
        if (active) setError("No se pudo obtener la ubicación");
      }
    };

    void getLocation();

    return () => {
      active = false;
    };
  }, []);

  return { location, error };
}
