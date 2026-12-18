#if UNITY_EDITOR
using System;
using System.IO;
using System.Collections.Generic;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.SceneManagement;

namespace Vil.Editor {
    public static class VilWorldImporter {
        [Serializable] private class Tile { public int tx, tz; public string model; }
        [Serializable] private class Map { public string schema; public int tileCount; public Tile[] tiles; }

        [MenuItem("Tools/VIL/Place exported GLB tiles into open scene")]
        private static void Import() {
            string file = EditorUtility.OpenFilePanel("Choose an exported world.json under Assets", Application.dataPath, "json");
            if (string.IsNullOrEmpty(file)) return;
            string root = Path.GetFullPath(Application.dataPath).TrimEnd(Path.DirectorySeparatorChar) + Path.DirectorySeparatorChar;
            string full = Path.GetFullPath(file);
            if (!full.StartsWith(root, StringComparison.Ordinal)) { Debug.LogError("First copy the export's entire folder into your project's Assets folder."); return; }
            Map map = JsonUtility.FromJson<Map>(File.ReadAllText(full));
            if (map == null || map.schema != "vil.world.1" || map.tiles == null || map.tileCount != map.tiles.Length || map.tileCount == 0) {
                Debug.LogError("Not a VIL world manifest."); return;
            }
            if (map.tileCount > 64 && !EditorUtility.DisplayDialog("Large static import", "This creates " + map.tileCount + " tile instances in the active scene. For streaming, import a smaller --rect or manage tiles individually. Continue?", "Place tiles", "Cancel")) return;
            var prefabs = new List<GameObject>(map.tiles.Length);
            foreach (Tile tile in map.tiles) {
                if (tile == null || string.IsNullOrEmpty(tile.model)) { Debug.LogError("Missing tile entry."); return; }
                string tileFile = Path.GetFullPath(Path.Combine(Path.GetDirectoryName(full), tile.model));
                if (!tileFile.StartsWith(root, StringComparison.Ordinal)) { Debug.LogError("Tile path is outside Assets."); return; }
                string asset = "Assets/" + tileFile.Substring(root.Length).Replace('\\', '/');
                var prefab = AssetDatabase.LoadAssetAtPath<GameObject>(asset);
                if (prefab == null) {
                    Debug.LogError("No imported model at " + asset + ". Install a glTF 2.0 editor importer first and let Unity finish importing. No objects were added.");
                    return;
                }
                prefabs.Add(prefab);
            }
            Scene scene = SceneManager.GetActiveScene();
            var world = new GameObject("VIL | exported tiles");
            Undo.RegisterCreatedObjectUndo(world, "Place VIL tiles");
            for (int i = 0; i < prefabs.Count; i++) {
                var instance = (GameObject)PrefabUtility.InstantiatePrefab(prefabs[i], scene);
                instance.transform.SetParent(world.transform, false);
                Undo.RegisterCreatedObjectUndo(instance, "Place VIL tile");
            }
            EditorSceneManager.MarkSceneDirty(scene);
            Selection.activeGameObject = world;
            Debug.Log("Placed " + prefabs.Count + " VIL tiles. The GLB scene nodes already include their world offsets.");
        }
    }
}
#endif
