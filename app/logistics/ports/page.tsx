"use client"

import { useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { MapPin, Ship, Globe } from "lucide-react"
import { Badge } from "@/components/ui/badge"

// Mock data for ports - in a real app, this would come from an API
const ports = [
  {
    id: "port-1",
    name: "Tema Port",
    country: "Ghana",
    city: "Tema",
    type: "Container Port",
    capacity: "Large",
    coordinates: { lat: 5.6197, lng: -0.0169 },
    facilities: ["Container Terminal", "Bulk Cargo", "Ro-Ro Terminal"],
    status: "active",
  },
  {
    id: "port-2",
    name: "Takoradi Port",
    country: "Ghana",
    city: "Takoradi",
    type: "Commercial Port",
    capacity: "Medium",
    coordinates: { lat: 4.8844, lng: -1.7554 },
    facilities: ["Bulk Cargo", "Container Terminal"],
    status: "active",
  },
  {
    id: "port-3",
    name: "Antwerp Port",
    country: "Belgium",
    city: "Antwerp",
    type: "Container Port",
    capacity: "Large",
    coordinates: { lat: 51.2602, lng: 4.4028 },
    facilities: ["Container Terminal", "Bulk Cargo", "Ro-Ro Terminal", "Liquid Bulk"],
    status: "active",
  },
  {
    id: "port-4",
    name: "Rotterdam Port",
    country: "Netherlands",
    city: "Rotterdam",
    type: "Container Port",
    capacity: "Large",
    coordinates: { lat: 51.9225, lng: 4.4792 },
    facilities: ["Container Terminal", "Bulk Cargo", "Liquid Bulk", "Ro-Ro Terminal"],
    status: "active",
  },
]

const routes = [
  {
    id: "route-1",
    origin: "Tema Port",
    destination: "Antwerp Port",
    distance: "5,200 km",
    duration: "18-22 days",
    frequency: "Weekly",
    status: "active",
  },
  {
    id: "route-2",
    origin: "Tema Port",
    destination: "Rotterdam Port",
    distance: "5,400 km",
    duration: "20-24 days",
    frequency: "Weekly",
    status: "active",
  },
  {
    id: "route-3",
    origin: "Takoradi Port",
    destination: "Antwerp Port",
    distance: "5,100 km",
    duration: "17-21 days",
    frequency: "Bi-weekly",
    status: "active",
  },
]

export default function LogisticsPortsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-slate-900">Ports & Routes Management</h1>
        <p className="text-slate-600 mt-1">Manage shipping ports and routes</p>
      </div>

      {/* Ports Section */}
      <div>
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-xl font-semibold text-slate-900">Ports</h2>
          <Button>
            <MapPin className="mr-2 h-4 w-4" />
            Add Port
          </Button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {ports.map((port) => (
            <Card key={port.id}>
              <CardHeader>
                <div className="flex justify-between items-start">
                  <CardTitle className="text-lg">{port.name}</CardTitle>
                  <Badge variant="default">{port.status}</Badge>
                </div>
                <p className="text-sm text-slate-600 flex items-center gap-1 mt-1">
                  <Globe className="h-4 w-4" />
                  {port.city}, {port.country}
                </p>
              </CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <p className="text-xs text-slate-500">Type</p>
                  <p className="text-sm font-medium">{port.type}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Capacity</p>
                  <p className="text-sm font-medium">{port.capacity}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Facilities</p>
                  <div className="flex flex-wrap gap-1 mt-1">
                    {port.facilities.map((facility, idx) => (
                      <Badge key={idx} variant="secondary" className="text-xs">
                        {facility}
                      </Badge>
                    ))}
                  </div>
                </div>
                <div className="pt-2 border-t">
                  <Button variant="outline" size="sm" className="w-full">
                    View Details
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      {/* Routes Section */}
      <div>
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-xl font-semibold text-slate-900">Shipping Routes</h2>
          <Button>
            <Ship className="mr-2 h-4 w-4" />
            Add Route
          </Button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {routes.map((route) => (
            <Card key={route.id}>
              <CardHeader>
                <div className="flex justify-between items-start">
                  <CardTitle className="text-lg">Route</CardTitle>
                  <Badge variant="default">{route.status}</Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <p className="text-xs text-slate-500">Origin</p>
                  <p className="text-sm font-medium">{route.origin}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Destination</p>
                  <p className="text-sm font-medium">{route.destination}</p>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <p className="text-xs text-slate-500">Distance</p>
                    <p className="text-sm font-medium">{route.distance}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Duration</p>
                    <p className="text-sm font-medium">{route.duration}</p>
                  </div>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Frequency</p>
                  <p className="text-sm font-medium">{route.frequency}</p>
                </div>
                <div className="pt-2 border-t">
                  <Button variant="outline" size="sm" className="w-full">
                    View Details
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </div>
  )
}
