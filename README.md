# Wobbly Delivery

A browser-based 3D arcade delivery game built with Babylon.js.

## Current MVP
- Third-person follow camera
- Procedural colorful Sunny Town route
- Cannon.js rigid-body scooter chassis with gravity, road friction and collision bodies
- Arcade motor, braking, lateral grip, steering and upright stabilization
- Keyboard and touch controls
- Parcel pickup and delivery objective
- Collectible coins, traffic hazards and parcel damage
- Timer, pause, results and retry flow
- Responsive landscape-first interface

## Run locally
Serve this folder with any static HTTP server (for example, `npx serve .`) and open the local URL. Babylon.js is currently loaded from its official CDN.

## Controls
- WASD / Arrow keys: accelerate, brake, steer
- Space: boost
- Mobile: on-screen steering, brake, boost and accelerate buttons

## Notes
This is the first playable arcade prototype. The current handling uses tuned arcade movement and explicit collision checks; full rigid-body suspension and expanded mission/garage progression are planned for subsequent milestones.
