# Build 0.39 camera coverage

The audit deployed all 26 registered missions and inspected 67 camera hit points after security-room mounting corrections. Two cameras were repositioned by the game at deployment. Sixty-three cameras have a clear sight line and a clear shot from another walkable tile.

| Mission | Floor | Camera | Tile | Finding |
|---|---:|---:|---|---|
| Dead Freight (docks) | 0 | 1 | (21, 16) | Only the camera’s own asphalt tile falls within a clear sight line. No separate walkable tile has coverage. |
| Scorched Ledger (burn) | 0 | 1 | (21, 16) | Same geometry and result as Dead Freight. |
| Glass Ceiling (tower) | 0 | 4 | (36, 24) | Wraith can see the camera through its glass tile. The glass intercepts a direct shot at its housing on deployment. |
| Closing the Books (audit) | 0 | 4 | (36, 24) | Same glass obstruction as Glass Ceiling. |

The checker uses the full authored sweep plus the 0.4-radian cone half-angle, a maximum range of 400 world pixels and the actual post-mount hit point. It checks tile centres first, then collision-clear positions on a four-pixel grid for narrow corners. Sight must work in both directions. The separate projectile check uses the game’s shot blockers and 13-pixel housing radius. Doors and glass are in their initial deployment state.

Run `node run.cjs cameras` in `tools/playtest` to list the findings. New failures fail the default regression. Set `HP_CAMERA_STRICT=1` to fail on any finding, including the four above.
