import { initializeApp } from 'firebase/app'
import {
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  GoogleAuthProvider,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut,
  reauthenticateWithPopup,
  reauthenticateWithCredential,
  EmailAuthProvider,
  deleteUser,
  connectAuthEmulator,
} from 'firebase/auth'
import {
  getFirestore,
  collection,
  doc,
  onSnapshot,
  setDoc,
  deleteDoc,
  deleteField,
  query,
  where,
  documentId,
  writeBatch,
  getDocsFromServer,
  getDocFromServer,
  limit,
  connectFirestoreEmulator,
} from 'firebase/firestore'
import { daySchema, itemSchema, type Entry } from '../model'
import type { Remote } from './repository'
const env = import.meta.env
const app = initializeApp({
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  appId: env.VITE_FIREBASE_APP_ID,
})
const auth = getAuth(app),
  db = getFirestore(app)
if (env.VITE_EMULATORS === 'true' && location.hostname === '127.0.0.1') {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
  connectFirestoreEmulator(db, '127.0.0.1', 8080)
}
export const observe = (fn: (id: string, name: string, email: string) => void) =>
  onAuthStateChanged(auth, (u) =>
    fn(u?.uid || '', u?.displayName || u?.email?.split('@')[0] || 'Friend', u?.email || ''),
  )
export const login = (email: string, password: string, signup: boolean) =>
  signup
    ? createUserWithEmailAndPassword(auth, email, password)
    : signInWithEmailAndPassword(auth, email, password)
export const google = () => signInWithPopup(auth, new GoogleAuthProvider())
export const reset = (email: string) => sendPasswordResetEmail(auth, email)
export const logout = () => signOut(auth)
// Firestore omits inapplicable subjects; day and template entries sync one hour per write.
function encode(e: Entry) {
  return e.subject ? e : { activity: e.activity, note: e.note }
}
function decode(data: Record<string, unknown>) {
  if (data.entries && typeof data.entries === 'object') {
    data.entries = Object.fromEntries(
      Object.entries(data.entries).map(([h, e]) => [h, { subject: null, ...e }]),
    )
  }
  return data
}
export function cloud(id: string): Remote {
  const col = (name: string) => collection(db, 'users', id, name)
  return {
    listen(kind, [a, b], receive, error) {
      const ref =
        kind === 'days'
          ? query(col(kind), where(documentId(), '>=', a), where(documentId(), '<=', b))
          : col(kind)
      return onSnapshot(
        ref,
        { includeMetadataChanges: true },
        (snap) => {
          if (snap.metadata.fromCache || snap.metadata.hasPendingWrites) return
          try {
            receive(
              kind === 'days'
                ? Object.fromEntries(
                    snap.docs.map((d) => [d.id, daySchema.parse(decode(d.data()))]),
                  )
                : Object.fromEntries(
                    snap.docs.map((d) => [d.id, itemSchema.parse(decode(d.data()))]),
                  ),
            )
          } catch (e) {
            error(e)
          }
        },
        (e) => {
          console.error(
            '[LifeTrack] Firestore listener failed',
            { collection: kind, range: [a, b] },
            e,
          )
          error(e)
        },
      )
    },
    async write(op) {
      if (auth.currentUser?.uid !== id) throw Error('Session changed')
      const ref = doc(col(op.kind), op.id)
      if (op.kind === 'items') {
        if (!op.value) return deleteDoc(ref)
        if (op.value.kind === 'template') {
          const current = await getDocFromServer(ref)
          const previous =
            current.exists() && current.data().kind === 'template'
              ? ((current.data().entries as Record<string, unknown> | undefined) ?? {})
              : {}
          const next = Object.fromEntries(
            Object.entries(op.value.entries).map(([h, e]) => [h, encode(e)]),
          )
          if (!current.exists() || current.data().kind !== 'template')
            await setDoc(ref, { kind: 'template', name: op.value.name, entries: {} })
          else
            await setDoc(
              ref,
              { kind: 'template', name: op.value.name },
              { mergeFields: ['kind', 'name'] },
            )
          for (const h of new Set([...Object.keys(previous), ...Object.keys(next)])) {
            if (JSON.stringify(previous[h]) === JSON.stringify(next[h])) continue
            await setDoc(
              ref,
              { entries: { [h]: next[h] ?? deleteField() } },
              { mergeFields: ['entries.' + h] },
            )
          }
          return
        }
        return setDoc(ref, op.value)
      }
      const changes = Object.entries(op.changes)
      if (changes.every(([, value]) => value === null) && !(await getDocFromServer(ref)).exists())
        return
      changes.sort(([, a], [, b]) => Number(b !== null) - Number(a !== null))
      for (const [h, value] of changes) {
        await setDoc(
          ref,
          {
            date: op.id,
            timezone: op.timezone,
            entries: { [h]: value ? encode(value) : deleteField() },
          },
          { mergeFields: ['date', 'timezone', 'entries.' + h] },
        )
      }
    },
  }
}
export async function removeAccount(password: string) {
  const user = auth.currentUser!
  if (user.providerData.some((p) => p.providerId === 'password'))
    await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email!, password))
  else await reauthenticateWithPopup(user, new GoogleAuthProvider())
  const root = doc(db, 'users', user.uid)
  await setDoc(root, { deleting: true })
  for (const kind of ['items', 'days']) {
    while (true) {
      const page = await getDocsFromServer(query(collection(root, kind), limit(200)))
      if (page.empty) break
      const batch = writeBatch(db)
      page.forEach((d) => batch.delete(d.ref))
      await batch.commit()
    }
  }
  await deleteUser(user)
}
export const needsPassword = () =>
  auth.currentUser?.providerData.some((p) => p.providerId === 'password')
