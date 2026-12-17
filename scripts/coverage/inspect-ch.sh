#!/usr/bin/env bash
# Logs what the Swiss BAKOM coverage layers (number of operators with 4G / 5G per 100 m
# cell, compiled from Swisscom, Sunrise and Salt) offer for download, so the Swiss tile
# build can be written against the real format. Read-only, public endpoints of geo.admin.ch.
set -u
for layer in ch.bakom.mobilnetz-4g ch.bakom.mobilnetz-5g; do
  echo "=== $layer: layer metadata"
  curl -sS -m 30 "https://api3.geo.admin.ch/rest/services/api/MapServer/${layer}?lang=de" | head -c 3000; echo
  echo "=== $layer: identify at Bern (LV95 2600000/1200000)"
  curl -sS -m 30 "https://api3.geo.admin.ch/rest/services/api/MapServer/identify?geometry=2600000,1200000&geometryType=esriGeometryPoint&layers=all:${layer}&mapExtent=2590000,1190000,2610000,1210000&imageDisplay=200,200,96&tolerance=1&sr=2056&returnGeometry=true" | head -c 3000; echo
  echo "=== $layer: STAC items"
  curl -sS -m 30 "https://data.geo.admin.ch/api/stac/v0.9/collections/${layer}/items" | head -c 3000; echo
  echo "=== $layer: legend"
  curl -sS -m 30 "https://api3.geo.admin.ch/rest/services/api/MapServer/${layer}/legend?lang=de" | head -c 3000; echo
done
echo "=== WMS capabilities (bakom mobilnetz)"
curl -sS -m 60 "https://wms.geo.admin.ch/?SERVICE=WMS&REQUEST=GetCapabilities&VERSION=1.3.0&lang=de" | tr '\n' ' ' | grep -oE '<Name>ch\.bakom\.mobilnetz[^<]*</Name>.{0,1200}' | head -c 5000; echo
