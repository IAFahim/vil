using System;
using System.Collections.Generic;
using System.Globalization;
#if UNITY_2022_1_OR_NEWER
using UnityEngine;
#endif

namespace Vil.Runtime
{
    public enum VilImporterAxes { MirrorX, MirrorZ }

    [Serializable]
    internal sealed class VilExportMap
    {
        public string schema = null;
        public int tileSizeM = 0;
        public int tileCount = 0;
        public int[] grid = null;
        public VilExportSpawn spawn = null;
        public VilExportTile[] tiles = null;
    }

    [Serializable]
    internal sealed class VilExportSpawn
    {
        public float x = 0f;
        public float z = 0f;
    }

    [Serializable]
    internal sealed class VilExportTile
    {
        public int tx = 0;
        public int tz = 0;
        public string model = null;
        public float[] origin = null;
    }

    internal readonly struct VilTileId : IEquatable<VilTileId>, IComparable<VilTileId>
    {
        public readonly int X;
        public readonly int Z;
        public VilTileId(int x, int z) { X = x; Z = z; }
        public bool Equals(VilTileId other) => X == other.X && Z == other.Z;
        public override bool Equals(object obj) => obj is VilTileId other && Equals(other);
        public override int GetHashCode() => unchecked((X * 397) ^ Z);
        public int CompareTo(VilTileId other) => Z != other.Z ? Z.CompareTo(other.Z) : X.CompareTo(other.X);
        public override string ToString() => X.ToString(CultureInfo.InvariantCulture) + "-" + Z.ToString(CultureInfo.InvariantCulture);
        public string NodeName => "Tile_" + ToString().Replace('-', '_');
    }

    internal sealed class VilGrid
    {
        private readonly HashSet<VilTileId> exported;
        public readonly int Size;
        public readonly int Columns;
        public readonly int Rows;
        public readonly double SpawnX;
        public readonly double SpawnZ;

        public VilGrid(VilExportMap map)
        {
            if (map == null || map.schema != "vil.world.1" || map.grid == null || map.grid.Length != 2 ||
                map.grid[0] < 1 || map.grid[1] < 1 || map.tileSizeM < 1 || map.tiles == null ||
                map.tileCount < 1 || map.tileCount != map.tiles.Length || (long)map.grid[0] * map.grid[1] < map.tileCount ||
                map.spawn == null)
                throw new ArgumentException("Expected a VIL world.json manifest with a valid metric grid.");
            Size = map.tileSizeM;
            Columns = map.grid[0];
            Rows = map.grid[1];
            SpawnX = map.spawn.x;
            SpawnZ = map.spawn.z;
            if (!TryTile(SpawnX, SpawnZ, out _)) throw new ArgumentException("The VIL spawn is outside the world.");
            exported = new HashSet<VilTileId>();
            foreach (var tile in map.tiles)
            {
                if (tile == null || tile.tx < 0 || tile.tx >= Columns || tile.tz < 0 || tile.tz >= Rows)
                    throw new ArgumentException("A VIL manifest tile is outside its world grid.");
                var id = new VilTileId(tile.tx, tile.tz);
                if (tile.model != "tiles/" + id + ".glb" || tile.origin == null || tile.origin.Length != 3 ||
                    tile.origin[0] != (double)id.X * Size || tile.origin[1] != 0 || tile.origin[2] != (double)id.Z * Size ||
                    !exported.Add(id))
                    throw new ArgumentException("Invalid or duplicate VIL manifest tile " + id + ".");
            }
        }

        public bool Contains(VilTileId id) => exported.Contains(id);

        public bool TryTile(double x, double z, out VilTileId id)
        {
            if (x >= 0 && x < (double)Columns * Size && z >= 0 && z < (double)Rows * Size)
            {
                id = new VilTileId((int)(x / Size), (int)(z / Size));
                return true;
            }
            id = default;
            return false;
        }
    }

    internal readonly struct VilProjection
    {
        private readonly int signX;
        private readonly int signZ;
        private readonly double anchorX;
        private readonly double anchorZ;

        public VilProjection(VilImporterAxes axes, double anchorX, double anchorZ)
        {
            if (axes != VilImporterAxes.MirrorX && axes != VilImporterAxes.MirrorZ) throw new ArgumentOutOfRangeException(nameof(axes));
            signX = axes == VilImporterAxes.MirrorX ? -1 : 1;
            signZ = axes == VilImporterAxes.MirrorZ ? -1 : 1;
            this.anchorX = anchorX;
            this.anchorZ = anchorZ;
        }

        public void ToLocal(double x, double z, out double localX, out double localZ)
        {
            localX = signX * (x - anchorX);
            localZ = signZ * (z - anchorZ);
        }

        public void ToExport(double localX, double localZ, out double x, out double z)
        {
            x = signX * localX + anchorX;
            z = signZ * localZ + anchorZ;
        }
    }

    internal sealed class VilWindow<T> where T : class
    {
        public const int MaxRadius = 3;
        public const int MaxNewPerStep = 4;
        private readonly VilGrid grid;
        private readonly HashSet<VilTileId> bound;
        private readonly Func<VilTileId, T> instantiate;
        private readonly Action<T> dispose;
        private readonly int budget;
        private readonly List<VilTileId> offsets;
        private readonly List<VilTileId> wanted;
        private readonly HashSet<VilTileId> wantedSet;
        private readonly Dictionary<VilTileId, T> live;
        private readonly List<VilTileId> leaving;
        private VilTileId center;
        private bool hasCenter;
        public int LiveCount => live.Count;

        public VilWindow(VilGrid grid, IEnumerable<VilTileId> bound, int radius, int budget,
            Func<VilTileId, T> instantiate, Action<T> dispose)
        {
            if (radius < 0 || radius > MaxRadius) throw new ArgumentOutOfRangeException(nameof(radius));
            if (budget < 1 || budget > MaxNewPerStep) throw new ArgumentOutOfRangeException(nameof(budget));
            this.grid = grid ?? throw new ArgumentNullException(nameof(grid));
            this.instantiate = instantiate ?? throw new ArgumentNullException(nameof(instantiate));
            this.dispose = dispose ?? throw new ArgumentNullException(nameof(dispose));
            this.bound = new HashSet<VilTileId>(bound);
            foreach (var tile in this.bound)
                if (!grid.Contains(tile)) throw new ArgumentException("Tile " + tile + " was not included in the selected export.");
            this.budget = budget;
            int diameter = radius * 2 + 1;
            int cap = diameter * diameter;
            offsets = new List<VilTileId>(cap);
            wanted = new List<VilTileId>(cap);
            wantedSet = new HashSet<VilTileId>(cap);
            live = new Dictionary<VilTileId, T>(cap);
            leaving = new List<VilTileId>(cap);
            for (int z = -radius; z <= radius; z++)
                for (int x = -radius; x <= radius; x++) offsets.Add(new VilTileId(x, z));
            offsets.Sort((a, b) =>
            {
                int d = (a.X * a.X + a.Z * a.Z).CompareTo(b.X * b.X + b.Z * b.Z);
                return d != 0 ? d : a.CompareTo(b);
            });
        }

        public void Step(double exportX, double exportZ)
        {
            if (!grid.TryTile(exportX, exportZ, out var cell))
            {
                if (hasCenter) Clear();
                return;
            }
            if (!hasCenter || !cell.Equals(center))
            {
                center = cell;
                hasCenter = true;
                wanted.Clear();
                wantedSet.Clear();
                foreach (var offset in offsets)
                {
                    var key = new VilTileId(center.X + offset.X, center.Z + offset.Z);
                    if (!bound.Contains(key)) continue;
                    wanted.Add(key);
                    wantedSet.Add(key);
                }
                ReleaseUnwanted();
            }
            if (live.Count == wanted.Count) return;
            int loaded = 0;
            foreach (var tile in wanted)
            {
                if (live.ContainsKey(tile)) continue;
                T instance = instantiate(tile);
                if (instance == null) throw new InvalidOperationException("Failed to create VIL tile " + tile + ".");
                live.Add(tile, instance);
                if (++loaded == budget) break;
            }
        }

        public void Clear()
        {
            hasCenter = false;
            wanted.Clear();
            wantedSet.Clear();
            ReleaseUnwanted();
        }

        private void ReleaseUnwanted()
        {
            leaving.Clear();
            foreach (var key in live.Keys)
                if (!wantedSet.Contains(key)) leaving.Add(key);
            leaving.Sort();
            foreach (var key in leaving)
            {
                var instance = live[key];
                live.Remove(key);
                dispose(instance);
            }
        }
    }

#if UNITY_2022_1_OR_NEWER
    [DisallowMultipleComponent]
    public sealed class VilTileWindow : MonoBehaviour
    {
        [Serializable]
        private sealed class TileBinding
        {
            public int x = 0;
            public int z = 0;
            public GameObject prefab = null;
        }

        [SerializeField] private TextAsset manifest = null;
        [SerializeField] private Transform observer = null;
        [SerializeField] private TileBinding[] models = null;
        [SerializeField] private VilImporterAxes importerAxes = VilImporterAxes.MirrorX;
        [SerializeField] private bool centerAtSpawn = true;
        [SerializeField] private bool addTerrainColliders = false;
        [SerializeField, Range(0, VilWindow<GameObject>.MaxRadius)] private int radius = 1;
        [SerializeField, Range(1, VilWindow<GameObject>.MaxNewPerStep)] private int newTilesPerFrame = 2;

        private VilWindow<GameObject> window;
        private VilProjection projection;
        private Transform instances;
        public int LiveTileCount => window == null ? 0 : window.LiveCount;

        private void OnEnable()
        {
            try
            {
                if (manifest == null || observer == null || models == null || models.Length == 0)
                    throw new InvalidOperationException("Assign the exported manifest, an observer and at least one imported tile prefab.");
                var grid = new VilGrid(JsonUtility.FromJson<VilExportMap>(manifest.text));
                var uncentered = new VilProjection(importerAxes, 0, 0);
                var bindings = new Dictionary<VilTileId, GameObject>(models.Length);
                foreach (var entry in models)
                {
                    if (entry == null || entry.prefab == null) throw new InvalidOperationException("An imported tile prefab is missing.");
                    var id = new VilTileId(entry.x, entry.z);
                    if (!grid.Contains(id)) throw new InvalidOperationException("Tile " + id + " is not in this world manifest.");
                    if (bindings.ContainsKey(id)) throw new InvalidOperationException("Tile " + id + " is bound more than once.");
                    var tileNode = CheckBakedOrigin(entry.prefab.transform, id, grid.Size, uncentered);
                    if (addTerrainColliders) CheckTerrain(tileNode, id);
                    bindings.Add(id, entry.prefab);
                }
                projection = new VilProjection(importerAxes, centerAtSpawn ? grid.SpawnX : 0, centerAtSpawn ? grid.SpawnZ : 0);
                var host = new GameObject("VIL | visible tiles").transform;
                host.SetParent(transform, false);
                projection.ToLocal(0, 0, out var x, out var z);
                host.localPosition = new Vector3((float)x, 0, (float)z);
                instances = host;
                window = new VilWindow<GameObject>(grid, bindings.Keys, radius, newTilesPerFrame,
                    id => CreateTile(bindings[id], host, id), Drop);
            }
            catch (Exception error) { StopWithError(error); }
        }

        private void LateUpdate()
        {
            if (window == null) return;
            if (observer == null) { window.Clear(); return; }
            Vector3 p = transform.InverseTransformPoint(observer.position);
            projection.ToExport(p.x, p.z, out var x, out var z);
            try { window.Step(x, z); }
            catch (Exception error) { StopWithError(error); }
        }

        private void StopWithError(Exception error)
        {
            Debug.LogError("VIL tile window: " + error.Message, this);
            enabled = false;
        }

        private static Transform FindTileNode(Transform root, string name)
        {
            if (root.name == name) return root;
            for (int i = 0; i < root.childCount; i++)
            {
                var match = FindTileNode(root.GetChild(i), name);
                if (match != null) return match;
            }
            return null;
        }

        private GameObject CreateTile(GameObject prefab, Transform host, VilTileId id)
        {
            var instance = Instantiate(prefab, host, false);
            if (!addTerrainColliders) return instance;
            try
            {
                var terrain = CheckTerrain(FindTileNode(instance.transform, id.NodeName), id);
                if (terrain.GetComponent<MeshCollider>() == null)
                {
                    var collider = terrain.gameObject.AddComponent<MeshCollider>();
                    collider.sharedMesh = terrain.sharedMesh;
                }
                return instance;
            }
            catch
            {
                // An instance that never entered the live window must also be deactivated.
                Drop(instance);
                throw;
            }
        }

        private static MeshFilter CheckTerrain(Transform tileNode, VilTileId id)
        {
            MeshFilter terrain = null;
            if (tileNode != null)
                for (int i = 0; i < tileNode.childCount; i++)
                {
                    var child = tileNode.GetChild(i);
                    if (child.name != "Terrain") continue;
                    if (terrain != null)
                        throw new InvalidOperationException("Tile " + id + " has duplicate Terrain nodes.");
                    terrain = child.GetComponent<MeshFilter>();
                    if (terrain == null || terrain.sharedMesh == null)
                        throw new InvalidOperationException("Terrain in tile " + id + " has no mesh.");
                }

            if (terrain == null)
                throw new InvalidOperationException("Tile " + id + " is missing its direct Terrain mesh node.");
            var existing = terrain.GetComponents<Collider>();
            if (existing.Length > 0 &&
                (existing.Length != 1 || !(existing[0] is MeshCollider mesh) ||
                 !mesh.enabled || mesh.isTrigger || mesh.convex || mesh.sharedMesh != terrain.sharedMesh))
                throw new InvalidOperationException("Terrain in tile " + id + " already has incompatible collision.");
            return terrain;
        }

        private static Transform CheckBakedOrigin(Transform prefabRoot, VilTileId id, int size, VilProjection uncentered)
        {
            var node = FindTileNode(prefabRoot, id.NodeName);
            if (node == null) throw new InvalidOperationException("Prefab " + prefabRoot.name + " is missing its " + id.NodeName + " node. Assign the GLB for " + id + ".");
            Vector3 offset = Vector3.zero;
            for (Transform t = node; ; t = t.parent)
            {
                offset = t.localPosition + t.localRotation * Vector3.Scale(t.localScale, offset);
                if (t == prefabRoot) break;
            }
            uncentered.ToLocal((double)id.X * size, (double)id.Z * size, out var x, out var z);
            if (!(Math.Abs(offset.x - x) <= 0.02 && Math.Abs(offset.y) <= 0.02 && Math.Abs(offset.z - z) <= 0.02))
                throw new InvalidOperationException("Prefab " + prefabRoot.name + " does not preserve tile " + id + "'s baked origin. Check the importer axis option and prefab transforms.");
            return node;
        }

        private static void Drop(GameObject item)
        {
            if (item == null) return;
            item.SetActive(false);
            Destroy(item);
        }

        private void OnDisable()
        {
            window?.Clear();
            window = null;
            if (instances != null) Drop(instances.gameObject);
            instances = null;
        }
    }
#endif
}
