"use client";

import { MapContainer, TileLayer, CircleMarker, Tooltip } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import type { CityActivity } from "@/lib/adminApi";

// Coordinates for major Indian cities so activity from the `city` field can be
// plotted. Names are matched case-insensitively; unknown cities are skipped
// from the map (still shown in the ranked list beside it).
const CITY_COORDS: Record<string, [number, number]> = {
  mumbai: [19.076, 72.8777],
  delhi: [28.6139, 77.209],
  "new delhi": [28.6139, 77.209],
  bangalore: [12.9716, 77.5946],
  bengaluru: [12.9716, 77.5946],
  hyderabad: [17.385, 78.4867],
  ahmedabad: [23.0225, 72.5714],
  chennai: [13.0827, 80.2707],
  kolkata: [22.5726, 88.3639],
  surat: [21.1702, 72.8311],
  pune: [18.5204, 73.8567],
  jaipur: [26.9124, 75.7873],
  lucknow: [26.8467, 80.9462],
  kanpur: [26.4499, 80.3319],
  nagpur: [21.1458, 79.0882],
  indore: [22.7196, 75.8577],
  thane: [19.2183, 72.9781],
  bhopal: [23.2599, 77.4126],
  visakhapatnam: [17.6868, 83.2185],
  patna: [25.5941, 85.1376],
  vadodara: [22.3072, 73.1812],
  ghaziabad: [28.6692, 77.4538],
  ludhiana: [30.901, 75.8573],
  agra: [27.1767, 78.0081],
  nashik: [19.9975, 73.7898],
  rajkot: [22.3039, 70.8022],
  coimbatore: [11.0168, 76.9558],
  kochi: [9.9312, 76.2673],
  chandigarh: [30.7333, 76.7794],
  gurgaon: [28.4595, 77.0266],
  gurugram: [28.4595, 77.0266],
  noida: [28.5355, 77.391],
  guwahati: [26.1445, 91.7362],
  bhubaneswar: [20.2961, 85.8245],
  dehradun: [30.3165, 78.0322],
  mysore: [12.2958, 76.6394],
  mysuru: [12.2958, 76.6394],
  jodhpur: [26.2389, 73.0243],
  raipur: [21.2514, 81.6296],
  ranchi: [23.3441, 85.3096],
  amritsar: [31.634, 74.8723],
};

export default function IndiaMap({ cities }: { cities: CityActivity[] }) {
  const points = cities
    .map((c) => {
      const coord = CITY_COORDS[c.city?.trim().toLowerCase()];
      return coord ? { ...c, coord } : null;
    })
    .filter((c): c is CityActivity & { coord: [number, number] } => c !== null);

  const maxActivity = Math.max(1, ...points.map((p) => p.projects + p.activeUsers));

  return (
    <MapContainer
      center={[22.9734, 78.6569]}
      zoom={4.4}
      minZoom={4}
      scrollWheelZoom={false}
      style={{ height: 420, width: "100%", background: "#0b1220" }}
      attributionControl={false}
    >
      <TileLayer url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png" />
      {points.map((p) => {
        const weight = (p.projects + p.activeUsers) / maxActivity;
        const radius = 6 + weight * 22;
        return (
          <CircleMarker
            key={p.city}
            center={p.coord}
            radius={radius}
            pathOptions={{
              color: p.activeUsers > 0 ? "#22b85a" : "#1864c6",
              fillColor: p.activeUsers > 0 ? "#22b85a" : "#1864c6",
              fillOpacity: 0.35,
              weight: 1.5,
            }}
          >
            <Tooltip direction="top" offset={[0, -4]} opacity={1}>
              <div style={{ fontSize: 12 }}>
                <strong>{p.city}</strong>
                <br />
                {p.projects} projects · {p.kw} kW
                {p.activeUsers > 0 && ` · ${p.activeUsers} active`}
              </div>
            </Tooltip>
          </CircleMarker>
        );
      })}
    </MapContainer>
  );
}
