import React, { useEffect, useState, useRef } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  TextInput,
  Modal,
  ActivityIndicator,
  Alert,
  RefreshControl,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import styles from './styles/styles';

/*
  Notas (ES - México):
  - Esta implementación usa JSONPlaceholder (https://jsonplaceholder.typicode.com)
    como API pública para ejemplos de publicaciones y usuarios. JSONPlaceholder
    acepta POST/PUT/DELETE y devuelve respuestas simuladas, pero no persiste
    cambios de forma permanente — es suficiente para demostrar sincronización.
  - Dependencia: @react-native-async-storage/async-storage. Si no la tienes:
      npm install @react-native-async-storage/async-storage
    o con expo:
      expo install @react-native-async-storage/async-storage

  Resumen de funcionamiento:
  - Caché local: guarda publicaciones en AsyncStorage con la clave 'posts_v1'.
  - Cola: almacena acciones pendientes (crear/editar/eliminar) en 'queue_v1'.
  - Sincronización: intenta enviar la cola al servidor; para conflictos se
    aplica una estrategia simple (last-write-wins) y se puede mostrar un aviso.
  - Actualizaciones optimistas: la UI refleja cambios de inmediato; la acción
    se encola y se procesa en segundo plano. Si falla la sincronización, se
    ajusta la UI según el resultado.
*/

const API_BASE = 'https://jsonplaceholder.typicode.com/posts';
const POSTS_KEY = 'posts_v1';
const QUEUE_KEY = 'queue_v1';
const TITULOS_ES = [
  'Introducción a React Native',
  'Desarrollo de Aplicaciones Móviles',
  'JavaScript Moderno',
  'Mejores Prácticas en Programación',
  'Desarrollo Frontend',
  'Backend con Node.js',
  'APIs REST',
  'Bases de Datos NoSQL',
  'Patrones de Diseño',
  'Testing en React Native'
];
const CONTENIDOS_ES = [
  'React Native es un framework poderoso para desarrollo móvil multiplataforma.',
  'Las aplicaciones móviles son fundamentales en el mundo actual.',
  'ES6+ ha revolucionado la forma de escribir JavaScript.',
  'Un código limpio y mantenible es clave para el éxito del proyecto.',
  'La experiencia de usuario es crucial en el desarrollo frontend.',
  'Node.js permite crear servidores escalables y eficientes.',
  'Las APIs REST son el estándar para comunicación entre sistemas.',
  'MongoDB y Firebase son opciones populares para bases de datos NoSQL.',
  'Los patrones de diseño ayudan a resolver problemas comunes.',
  'El testing es fundamental para garantizar la calidad del software.'
];
const AUTORES_ES = [
  'María González',
  'Carlos Rodríguez',
  'Ana Martínez',
  'Juan Pérez',
  'Laura Sánchez'
];

export default function App() {
  const [posts, setPosts] = useState([]); // local posts
  const [users, setUsers] = useState({}); // id -> user
  const [page, setPage] = useState(1);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [authorFilter, setAuthorFilter] = useState('');
  const [selectedPost, setSelectedPost] = useState(null);
  const [editingPost, setEditingPost] = useState(null);
  const [queue, setQueue] = useState([]);
  const [syncStatus, setSyncStatus] = useState('idle'); // valores internos: idle, syncing, pending, synced, error
  const isInitialLoaded = useRef(false);

  useEffect(() => {
    // Cargar primero la caché local (publicaciones y cola), luego intentar
    // traer datos remotos y sincronizar la cola.
    (async () => {
      await loadUsers();
      await loadLocalData();
      // obtener la primera página desde la API (reemplaza/mezcla con local)
      fetchPage(1, true);
      // intentar procesar la cola pendiente
      processQueue();
    })();
  }, []);

  useEffect(() => {
    // persist queue when it changes
    AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(queue)).catch(() => {});
    // update syncStatus indicator
    if (queue.length === 0) setSyncStatus('synced');
    else setSyncStatus('pending');
  }, [queue]);

  async function loadUsers() {
    try {
      const res = await fetch(`${API_BASE}/users`);
      const data = await res.json();
      const map = {};
      data.forEach((u) => (map[u.id] = u));
      setUsers(map);
    } catch (e) {
      // ignorar si falla; los nombres de usuario quedarán desconocidos
    }
  }

  async function loadLocalData() {
    try {
      const [pRaw, qRaw] = await Promise.all([
        AsyncStorage.getItem(POSTS_KEY),
        AsyncStorage.getItem(QUEUE_KEY),
      ]);
      if (pRaw) setPosts(JSON.parse(pRaw));
      if (qRaw) setQueue(JSON.parse(qRaw));
    } catch (e) {
      console.warn('Failed to load local data', e);
    }
  }



  async function savePostsLocal(nextPosts) {
    setPosts(nextPosts);
    try {
      await AsyncStorage.setItem(POSTS_KEY, JSON.stringify(nextPosts));
    } catch (e) {
      console.warn('Error guardando publicaciones localmente', e);
    }
  }







  async function fetchPage(p = 1, replace = false) {
    try {
      if (p === 1) setRefreshing(true);
      else setLoadingMore(true);
      
      const res = await fetch(API_BASE);
      
      // Get the response as text first
      const text = await res.text();
      
      if (!res.ok) {
        console.warn('Error de servidor:', text);
        return;
      }

      if (!text.trim()) {
        console.warn('Respuesta vacía del servidor');
        return;
      }

      let data;
      try {
        data = JSON.parse(text);
        // Convertimos los datos a español
        data = data.map(post => ({
          id: post.id,
          titulo: TITULOS_ES[post.id % TITULOS_ES.length],
          contenido: CONTENIDOS_ES[post.id % CONTENIDOS_ES.length],
          autorNombre: AUTORES_ES[post.id % AUTORES_ES.length],
          fechaActualizacion: Date.now() - (post.id * 86400000) // Un día menos por cada id
        }));
        // Limitamos los resultados según la página
        const startIndex = (p - 1) * 10;
        const endIndex = startIndex + 10;
        data = data.slice(startIndex, endIndex);
      } catch (e) {
        console.warn('Error parseando JSON:', text);
        return;
      }
      
      let next = replace ? data : [...posts, ...data];
      // dedupe by id (keep latest)
      const map = {};
      next.forEach((it) => {
        map[it.id] = it;
      });
      next = Object.values(map).sort((a, b) => {
        const dateA = new Date(b.fechaActualizacion).getTime();
        const dateB = new Date(a.fechaActualizacion).getTime();
        return dateA - dateB;
      });
      await savePostsLocal(next);
      setPage(p);
    } catch (e) {
      console.warn('Fetch page failed', e);
    } finally {
      setRefreshing(false);
      setLoadingMore(false);
    }
  }

  function filteredPosts() {
      return posts.filter((p) => {
      const q = search.trim().toLowerCase();
      const authorQ = authorFilter.trim().toLowerCase();
      if (q) {
        if (!p.titulo.toLowerCase().includes(q) && !p.contenido.toLowerCase().includes(q)) return false;
      }
      if (authorQ) {
        if (!(p.autorNombre && p.autorNombre.toLowerCase().includes(authorQ))) return false;
      }
      return true;
    });
  }

  function enqueue(action) {
    // action: {type: 'create'|'edit'|'delete', post, tempId?}
    const next = [...queue, action];
    setQueue(next);
  }

  async function processQueue() {
    if (queue.length === 0) return;
    setSyncStatus('syncing');
    let nextQueue = [...queue];
    
    try {
      for (let i = 0; i < nextQueue.length; i++) {
        const action = nextQueue[i];
        let res, text, server;

        try {
          if (action.type === 'create') {
            res = await fetch(API_BASE, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                titulo: action.post.titulo,
                contenido: action.post.contenido,
                autor: action.post.autorNombre || 'Anónimo',
                fecha: Date.now()
              }),
            });
            
            text = await res.text();
            if (!res.ok) {
              console.warn('Error del servidor en create:', text);
              setSyncStatus('error');
              continue;
            }

            try {
              server = JSON.parse(text);
              // Convertir respuesta a español
              server = {
                id: server.id,
                titulo: action.post.titulo,
                contenido: action.post.contenido,
                autorNombre: action.post.autorNombre || AUTORES_ES[0],
                fechaActualizacion: Date.now()
              };
            } catch (e) {
              console.warn('Error parseando respuesta JSON:', text);
              setSyncStatus('error');
              continue;
            }
            // el servidor devuelve un id; reemplazar el id temporal en las publicaciones locales
            const replaced = posts.map((p) => 
              p.id === action.tempId ? { ...server, autorNombre: p.autorNombre, fechaActualizacion: Date.now() } : p
            );
            await savePostsLocal(replaced);
            // remove from queue
            nextQueue.splice(i, 1);
            i--; // adjust index since we removed an item

          } else if (action.type === 'edit') {
            res = await fetch(`${API_BASE}/${action.post.id}`, {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                titulo: action.post.titulo,
                contenido: action.post.contenido,
                fecha: Date.now()
              }),
            });
            
            text = await res.text();
            if (!res.ok) {
              console.warn('Error del servidor en edit:', text);
              setSyncStatus('error');
              continue;
            }

            try {
              server = JSON.parse(text);
            } catch (e) {
              console.warn('Error parseando respuesta JSON:', text);
              setSyncStatus('error');
              continue;
            }
            
            // detección de conflicto simple: mezclar respuesta del servidor
            const merged = posts.map((p) => 
              p.id === action.post.id ? { ...p, ...server, fechaActualizacion: Date.now() } : p
            );
            await savePostsLocal(merged);
            nextQueue.splice(i, 1);
            i--; // adjust index since we removed an item

          } else if (action.type === 'delete') {
            res = await fetch(`${API_BASE}/${action.post.id}`, { method: 'DELETE' });
            
            text = await res.text();
            if (!res.ok) {
              console.warn('Error del servidor en delete:', text);
              setSyncStatus('error');
              continue;
            }

            const filtered = posts.filter((p) => p.id !== action.post.id);
            await savePostsLocal(filtered);
            nextQueue.splice(i, 1);
            i--; // adjust index since we removed an item
          }
        } catch (e) {
          // error de red u otro
          console.warn('Error procesando acción:', e);
          setSyncStatus('error');
          continue;
        }
      }
      
      // Update queue state after processing all actions
      setQueue(nextQueue);
      setSyncStatus(nextQueue.length === 0 ? 'synced' : 'pending');
    } catch (e) {
      console.error('Error fatal procesando cola:', e);
      setSyncStatus('error');
    }
  }

  function optimisticCreate({ titulo, contenido, userId }) {
    // create a temp id
    const tempId = `t_${Date.now()}`;
    const newPost = {
      id: tempId,
      titulo,
      contenido,
      userId: userId || 1,
      autorNombre: users[userId] ? users[userId].name : `Usuario ${userId || 1}`,
      fechaActualizacion: Date.now(),
    };
    savePostsLocal([newPost, ...posts]);
    enqueue({ type: 'create', post: newPost, tempId });
    // attempt to process immediately
    processQueue();
  }

  function optimisticEdit(postId, { titulo, contenido }) {
    const updated = posts.map((p) => (p.id === postId ? { ...p, titulo, contenido, fechaActualizacion: Date.now() } : p));
    // Guardar inmediatamente la versión local
    savePostsLocal(updated);
    enqueue({ type: 'edit', post: { id: postId, titulo, contenido } });
    processQueue();
  }

  function optimisticDelete(postId) {
    const removed = posts.filter((p) => p.id !== postId);
    savePostsLocal(removed);
    enqueue({ type: 'delete', post: { id: postId } });
    processQueue();
  }

  function openCreate() {
    setEditingPost({ titulo: '', contenido: '', userId: 1 });
  }

  function openEdit(p) {
    setEditingPost({ ...p });
  }

  function submitEdit(item) {
    if (!item.titulo || !item.contenido) {
      Alert.alert('Validación', 'Por favor proporciona título y contenido');
      return;
    }
    if (String(item.id).startsWith('t_')) {
      // temp create -> create
      optimisticCreate({ titulo: item.titulo, contenido: item.contenido, userId: item.userId });
    } else if (editingPost && editingPost.id) {
      optimisticEdit(item.id, { titulo: item.titulo, contenido: item.contenido });
    } else {
      optimisticCreate({ titulo: item.titulo, contenido: item.contenido, userId: item.userId });
    }
    setEditingPost(null);
  }

  function renderPost({ item }) {
    return (
      <TouchableOpacity style={styles.card} onPress={() => setSelectedPost(item)}>
        <Text style={styles.title}>{item.titulo}</Text>
        <Text style={styles.meta}>{item.autorNombre} · {new Date(item.fechaActualizacion).toLocaleString()}</Text>
        <Text numberOfLines={2} style={styles.snippet}>{item.contenido}</Text>
      </TouchableOpacity>
    );
  }

  async function onRefresh() {
    setRefreshing(true);
    await fetchPage(1, true);
    // try to process queue after refresh
    await processQueue();
    setRefreshing(false);
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Publicaciones</Text>
        <View style={styles.searchRow}>
          <TextInput
            placeholder="Buscar título/contenido..."
            style={styles.searchInput}
            value={search}
            onChangeText={setSearch}
          />
          <TouchableOpacity style={styles.button} onPress={openCreate}>
            <Text style={styles.buttonText}>Nuevo</Text>
          </TouchableOpacity>
        </View>
        <View style={{ marginTop: 8 }}>
          <TextInput
            placeholder="Filtrar por autor"
            style={[styles.searchInput, { marginRight: 0 }]}
            value={authorFilter}
            onChangeText={setAuthorFilter}
          />
        </View>
        <View style={{ marginTop: 8, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={styles.smallText}>Sincronización: {
            syncStatus === 'synced' ? 'Completada' :
            syncStatus === 'syncing' ? 'En progreso...' :
            syncStatus === 'pending' ? 'Pendiente' :
            syncStatus === 'error' ? 'Error' : 'Inactiva'
          }</Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TouchableOpacity style={[styles.button, { marginRight: 8 }]} onPress={() => { fetchPage(1, true); processQueue(); }}>
              <Text style={styles.buttonText}>Sincronizar</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.button} onPress={() => { setPage(1); fetchPage(1, true); }}>
              <Text style={styles.buttonText}>Actualizar</Text>
            </TouchableOpacity>
          </View>
        </View>

      </View>

      <FlatList
        style={styles.list}
        data={filteredPosts()}
        keyExtractor={(i) => String(i.id)}
        renderItem={renderPost}
        onEndReached={() => fetchPage(page + 1)}
        onEndReachedThreshold={0.5}
        ListFooterComponent={() => loadingMore ? <ActivityIndicator /> : null}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      />

      {/* Detail Modal */}
      <Modal visible={!!selectedPost} animationType="slide" onRequestClose={() => setSelectedPost(null)}>
        {selectedPost && (
          <SafeAreaView style={styles.detailContainer}>
            <ScrollView>
                <Text style={styles.detailTitle}>{selectedPost.titulo}</Text>
                <Text style={[styles.smallText, { marginTop: 6 }]}>{selectedPost.autorNombre} · {new Date(selectedPost.fechaActualizacion).toLocaleString()}</Text>
                <Text style={styles.detailBody}>{selectedPost.contenido}</Text>
            </ScrollView>
            <View style={{ marginTop: 12, flexDirection: 'row', justifyContent: 'space-between' }}>
              <TouchableOpacity style={styles.button} onPress={() => { openEdit(selectedPost); setSelectedPost(null); }}>
                <Text style={styles.buttonText}>Editar</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.button, { backgroundColor: '#ef4444' }]} onPress={() => {
                Alert.alert('Eliminar', '¿Eliminar esta publicación?', [
                  { text: 'Cancelar', style: 'cancel' },
                  { text: 'Eliminar', style: 'destructive', onPress: () => { optimisticDelete(selectedPost.id); setSelectedPost(null); } },
                ]);
              }}>
                <Text style={styles.buttonText}>Eliminar</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.button, { backgroundColor: '#64748b' }]} onPress={() => setSelectedPost(null)}>
                <Text style={styles.buttonText}>Cerrar</Text>
              </TouchableOpacity>
            </View>
          </SafeAreaView>
        )}
      </Modal>

      {/* Create / Edit Modal */}
      <Modal visible={!!editingPost} animationType="slide" onRequestClose={() => setEditingPost(null)}>
        {editingPost && (
          <SafeAreaView style={styles.detailContainer}>
            <Text style={styles.detailTitle}>{editingPost && editingPost.id ? 'Editar publicación' : 'Crear publicación'}</Text>
            <TextInput style={styles.input} placeholder="Título" value={editingPost.titulo} onChangeText={(t) => setEditingPost((s) => ({ ...s, titulo: t }))} />
            <TextInput style={[styles.input, { height: 120 }]} multiline placeholder="Contenido" value={editingPost.contenido} onChangeText={(t) => setEditingPost((s) => ({ ...s, contenido: t }))} />
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 12 }}>
              <TouchableOpacity style={styles.button} onPress={() => submitEdit(editingPost)}>
                <Text style={styles.buttonText}>Guardar</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.button, { backgroundColor: '#64748b' }]} onPress={() => setEditingPost(null)}>
                <Text style={styles.buttonText}>Cancelar</Text>
              </TouchableOpacity>
            </View>
          </SafeAreaView>
        )}
      </Modal>


    </SafeAreaView>
  );
}

// Traducción simple de estados de sincronización para mostrar en la UI

