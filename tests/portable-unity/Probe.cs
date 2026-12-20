using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Text.Json;
using UnityEngine;
using Vil.Runtime;

static class Probe
{
    const BindingFlags Hidden = BindingFlags.Instance|BindingFlags.NonPublic;
    static int passes;
    static void Assert(bool cond, string m) {
        if(!cond) throw new Exception(m);
        passes++;
    }
    static GameObject Child(GameObject parent, string name) {
        var node=new GameObject(name); node.transform.SetParent(parent.transform,false);return node;
    }
    static (GameObject,GameObject) Prefab(string fullPath, bool compatible=false, bool incompatible=false, bool duplicate=false) {
        byte[] bytes=File.ReadAllBytes(fullPath);
        using var doc=JsonDocument.Parse(new ReadOnlyMemory<byte>(bytes,20,BitConverter.ToInt32(bytes,12)));
        var tile=doc.RootElement.GetProperty("nodes")[1];
        var bare=new GameObject("Imported GLB wrapper");
        var tileObject=Child(Child(bare,"VIL_scene"),tile.GetProperty("name").GetString());
        var tr=tile.GetProperty("translation");
        tileObject.transform.localPosition=new Vector3(-tr[0].GetSingle(),tr[1].GetSingle(),tr[2].GetSingle());
        var terrain=Child(tileObject,"Terrain");
        var mesh=terrain.AddComponent<MeshFilter>();
        mesh.sharedMesh=new Mesh();
        if (compatible) terrain.AddComponent<MeshCollider>().sharedMesh=mesh.sharedMesh;
        if (incompatible) terrain.AddComponent<BoxCollider>();
        if (duplicate) Child(tileObject,"Terrain").AddComponent<MeshFilter>().sharedMesh=new Mesh();
        Child(tileObject,"Water").AddComponent<MeshFilter>().sharedMesh=new Mesh();
        Child(tileObject,"Village assets").AddComponent<MeshFilter>().sharedMesh=new Mesh();
        return (bare,terrain);
    }
    static void Assign(object o,string n,object v) => o.GetType().GetField(n,BindingFlags.Instance|BindingFlags.NonPublic|BindingFlags.Public).SetValue(o,v);
    static void Call(object o,string n) => o.GetType().GetMethod(n,Hidden).Invoke(o,null);
    static (VilTileWindow,Transform) Create(string data,bool enable,GameObject a,GameObject b) {
        var host=new GameObject("Host");
        var w=host.AddComponent<VilTileWindow>();
        var observer=new GameObject("Observer").transform;
        observer.localPosition=new Vector3(100,7,-100);
        Assign(w,"manifest",new TextAsset(File.ReadAllText(Path.Combine(data,"world.json"))));
        Assign(w,"observer",observer);
        Assign(w,"radius",0);
        w.GetType().GetField("addTerrainColliders",Hidden)?.SetValue(w,enable);
        var t=typeof(VilTileWindow).GetNestedType("TileBinding",BindingFlags.NonPublic);
        var arr=Array.CreateInstance(t,2);
        for(int i=0;i<2;i++){
            var entry=Activator.CreateInstance(t,true);
            Assign(entry,"x",27+i);Assign(entry,"z",19);Assign(entry,"prefab",i==0?a:b);arr.SetValue(entry,i);
        }
        Assign(w,"models",arr);
        Call(w,"OnEnable");
        return (w,observer);
    }
    static IEnumerable<GameObject> Children(GameObject o) {
        if(!o.activeInHierarchy) yield break;
        yield return o;
        for(int i=0;i<o.transform.childCount;i++)
            foreach(var c in Children(o.transform.GetChild(i).gameObject)) yield return c;
    }
    static MeshCollider[] Active(VilTileWindow w) => Children(w.gameObject).SelectMany(g=>g.GetComponents<MeshCollider>()).ToArray();
    static int Main(string[] args) {
      try {
        var data=args[0]; string aPath=Path.Combine(data,"tiles","27-19.glb"),bPath=Path.Combine(data,"tiles","28-19.glb");
        var (a,pa)=Prefab(aPath); var (b,pb)=Prefab(bPath,compatible:true);
        var (off,_)=Create(data,false,a,b);Call(off,"LateUpdate");
        Assert(off.LiveTileCount==1&&Active(off).Length==0,"Disabled option should preserve render-only behavior");
        var (w,viewer)=Create(data,true,a,b);Call(w,"LateUpdate");
        Assert(w.LiveTileCount==1 && Active(w).Length==1,"Expected one terrain collider in opted-in stock-empty tile");
        var first=Active(w)[0];
        Assert(first.gameObject.name=="Terrain" && first.sharedMesh==pa.GetComponent<MeshFilter>().sharedMesh,"Only exact Terrain mesh collision");
        Assert(pa.GetComponents<Collider>().Length==0,"Prefab asset untouched");
        viewer.localPosition=new Vector3(-100,7,-100);Call(w,"LateUpdate");
        Assert(!first.gameObject.activeInHierarchy && Active(w).Length==1,"Eviction deactivates colliders immediately, compatible existing one not duplicated");
        Assert(Active(w)[0].sharedMesh==pb.GetComponent<MeshFilter>().sharedMesh,"Neighbor uses its own baked terrain");
        viewer.localPosition=new Vector3(100,7,-100);Call(w,"LateUpdate");
        Assert(Active(w).Length==1 && Active(w)[0]!=first,"Reload has exactly one new collider");
        w.enabled=false;
        Assert(Active(w).Length==0 && w.LiveTileCount==0,"Disable removes physics");
        var (bad,_) = Prefab(aPath,incompatible:true);
        var (badWindow,_) = Create(data,true,bad,b);
        Assert(!badWindow.enabled&&Debug.errors.Last().Contains("incompatible collision")&&Active(badWindow).Length==0,"Unsupported existing collision rejected before placement");
        var (dup,_) = Prefab(aPath,duplicate:true);
        var (dupWindow,_) = Create(data,true,dup,b);
        Assert(!dupWindow.enabled&&Debug.errors.Last().Contains("duplicate Terrain nodes"),"Ambiguous imported terrain rejected");
        Console.WriteLine("VIL_TERRAIN_MANAGED "+passes+" assertions passed");return 0;
      } catch(Exception e) { Console.Error.WriteLine(e);return 1; }
    }
}
