# Optional Unity-helper regression

This uses .NET 10 with a small Unity API stub (no NuGet dependencies). It exercises the actual runtime component source; it does not run Unity or test physics. The browser project's Node tests don't require .NET.

From the repo root, export two neighboring tiles and run with temporary artifacts:

```bash
demo="$(mktemp -d)"
node tools/export-world.mjs --out "$demo/world" --rect 27,19,2,1 --segments 16
dotnet run --project tests/portable-unity/Probe.csproj --artifacts-path "$demo/dotnet" -- "$demo/world"
```

The tests check opt-in and default-off behavior, correct collider mesh, untouched prefab, eviction while Destroy is deferred, reuse of an authored collider, clean reload and disable, and clear errors for incompatible pre-existing collision or duplicate Terrain nodes. You can run the same test against a different source file with `-p:VilSource=/absolute/path/to/VilTileWindow.cs` before the final `--`.
