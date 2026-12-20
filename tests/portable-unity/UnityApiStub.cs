using System;
using System.Collections.Generic;
using System.Linq;
using System.Reflection;
using System.Text.Json;

namespace UnityEngine
{
    public sealed class SerializeField : Attribute {}
    public sealed class RangeAttribute : Attribute { public RangeAttribute(float min, float max) {} }
    public sealed class DisallowMultipleComponent : Attribute {}
    public struct Vector3 {
        public float x,y,z;
        public Vector3(float x,float y,float z) { this.x=x;this.y=y;this.z=z; }
        public static Vector3 zero => new Vector3(0,0,0);
        public static Vector3 one => new Vector3(1,1,1);
        public static Vector3 operator +(Vector3 a,Vector3 b) => new Vector3(a.x+b.x,a.y+b.y,a.z+b.z);
        public static Vector3 operator -(Vector3 a,Vector3 b) => new Vector3(a.x-b.x,a.y-b.y,a.z-b.z);
        public static Vector3 Scale(Vector3 a,Vector3 b) => new Vector3(a.x*b.x,a.y*b.y,a.z*b.z);
    }
    public struct Quaternion { public static Vector3 operator *(Quaternion q,Vector3 v) => v; }
    public class Component {
        public GameObject gameObject {get; internal set;}
        public Transform transform => gameObject.transform;
        public T GetComponent<T>() where T:Component => gameObject.GetComponent<T>();
        public T[] GetComponents<T>() where T:Component => gameObject.GetComponents<T>();
    }
    public class Transform : Component {
        internal readonly List<Transform> children = new List<Transform>();
        public string name=>gameObject.name;
        public int childCount => children.Count;
        public Transform GetChild(int i) => children[i];
        public Transform parent {get; private set;}
        public Vector3 localPosition, localScale = Vector3.one;
        public Quaternion localRotation;
        public Vector3 position => parent == null ? localPosition : parent.position + localPosition;
        public Vector3 InverseTransformPoint(Vector3 p) => p-position;
        public void SetParent(Transform t, bool world) { parent?.children.Remove(this); parent=t; t?.children.Add(this); }
    }
    public class MonoBehaviour : Component {
        private bool active = true;
        public bool enabled {
            get => active; set {
                if (active==value) return;
                active=value;
                if (!value) GetType().GetMethod("OnDisable", BindingFlags.Instance|BindingFlags.NonPublic)?.Invoke(this, null);
            }
        }
        protected static GameObject Instantiate(GameObject prefab, Transform parent,bool world) {
            var result = prefab.DeepClone();
            result.transform.SetParent(parent,world);
            return result;
        }
        // Retain inactive objects until this harness arbitrarily flushes, emulating deferred destruction.
        protected static void Destroy(GameObject item) => GameObject.destroyed.Add(item);
    }
    public class Collider : Component { public bool enabled=true, isTrigger=false; }
    public class MeshCollider : Collider { public Mesh sharedMesh; public bool convex; }
    public class BoxCollider : Collider {}
    public class Mesh {}
    public class MeshFilter : Component { public Mesh sharedMesh; }
    public class TextAsset { public readonly string text; public TextAsset(string text) { this.text=text; } }
    public static class JsonUtility {
        public static T FromJson<T>(string s) => JsonSerializer.Deserialize<T>(s,new JsonSerializerOptions{IncludeFields=true});
    }
    public static class Debug { public static readonly List<string> errors=new List<string>(); public static void LogError(string s,Component c) => errors.Add(s); }
    public class GameObject {
        public readonly string name;
        public readonly Transform transform;
        private readonly List<Component> components=new List<Component>();
        public static readonly List<GameObject> destroyed=new List<GameObject>();
        public bool activeSelf=true;
        public bool activeInHierarchy=>activeSelf&&(transform.parent==null||transform.parent.gameObject.activeInHierarchy);
        public GameObject(string n) { name=n; transform=AddComponent<Transform>(); }
        public void SetActive(bool b) { activeSelf=b; }
        public T AddComponent<T>() where T:Component,new() { var c=new T{gameObject=this};components.Add(c);return c; }
        public T GetComponent<T>() where T:Component => components.OfType<T>().FirstOrDefault();
        public T[] GetComponents<T>() where T:Component => components.OfType<T>().ToArray();
        public GameObject DeepClone() {
            var c=new GameObject(name);
            c.activeSelf=activeSelf;
            c.transform.localPosition=transform.localPosition; c.transform.localScale=transform.localScale;
            foreach(var item in components) {
                if(item is MeshFilter f) c.AddComponent<MeshFilter>().sharedMesh=f.sharedMesh;
                if(item is MeshCollider m) { var x=c.AddComponent<MeshCollider>();x.sharedMesh=m.sharedMesh;x.convex=m.convex;x.enabled=m.enabled;x.isTrigger=m.isTrigger; }
                if(item is BoxCollider b) c.AddComponent<BoxCollider>();
            }
            foreach(var child in transform.children) child.gameObject.DeepClone().transform.SetParent(c.transform,false);
            return c;
        }
    }
}
