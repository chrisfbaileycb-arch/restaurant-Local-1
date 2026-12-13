import {
  db,
  doc,
  getDoc,
  getDocs,
  setDoc,
  collection,
  query,
  limit,
  onSnapshot,
  ensureFirebaseAuth,
} from './firebase';
import type { OpsState, AuditEntry, ShiftNote } from './opsStore';
import type { KDSTicket } from '@/data/kds';
import type { InventoryItem } from '@/data/inventory';
import { INITIAL_INVENTORY } from '@/data/inventory';
import { INITIAL_KDS_TICKETS } from '@/data/kds';
import { DEMO_MENU, MENU_CATEGORIES } from '@/data/menu';
import { DEFAULT_TAX_RATE } from '@/data/platform';

const OPS_STATE_DOC_ID = 'current_ops_state';
const DEFAULT_SHOP_ID = 'shop_vibe_main';

let isSeeding = false;
let hasSeeded = false;

/**
 * Seed initial Firestore collections if the database is newly provisioned.
 * This guarantees immediate, non-empty data for all system views while
 * persisting all subsequent edits directly to Firebase Firestore.
 */
export async function seedFirestoreDefaults(): Promise<void> {
  if (isSeeding || hasSeeded) return;
  isSeeding = true;

  try {
    await ensureFirebaseAuth();

    // 1. Check if shops collection has documents
    const shopDocRef = doc(db, 'shops', DEFAULT_SHOP_ID);
    const shopSnap = await getDoc(shopDocRef).catch(() => null);

    if (!shopSnap || !shopSnap.exists()) {
      await setDoc(shopDocRef, {
        id: DEFAULT_SHOP_ID,
        name: 'Love Local Eats / Vibe Kitchen',
        address: '104 E 4th Street, Austin, TX 78701',
        phone: '(512) 890-4412',
        tax_rate: DEFAULT_TAX_RATE || 0.0825,
        currency: 'USD',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }, { merge: true });

      // Seed menu categories & items
      for (let i = 0; i < MENU_CATEGORIES.length; i++) {
        const catName = MENU_CATEGORIES[i];
        const catId = `cat_${catName.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`;
        await setDoc(doc(db, 'menu_categories', catId), {
          id: catId,
          shop_id: DEFAULT_SHOP_ID,
          name: catName,
          position: i,
          created_at: new Date().toISOString(),
        }, { merge: true });
      }

      for (const item of DEMO_MENU) {
        await setDoc(doc(db, 'menu_items', item.id), {
          ...item,
          shop_id: DEFAULT_SHOP_ID,
          updated_at: new Date().toISOString(),
        }, { merge: true });
      }
    }

    // 2. Check and seed inventory_items
    const invSnap = await getDocs(query(collection(db, 'inventory_items'), limit(1))).catch(() => null);
    if (!invSnap || invSnap.empty) {
      for (const inv of INITIAL_INVENTORY) {
        await setDoc(doc(db, 'inventory_items', inv.id), {
          ...inv,
          updated_at: new Date().toISOString(),
        }, { merge: true });
      }
    }

    // 3. Check and seed kds_tickets
    const kdsSnap = await getDocs(query(collection(db, 'kds_tickets'), limit(1))).catch(() => null);
    if (!kdsSnap || kdsSnap.empty) {
      for (const ticket of INITIAL_KDS_TICKETS) {
        await setDoc(doc(db, 'kds_tickets', ticket.id), {
          ...ticket,
          updated_at: new Date().toISOString(),
        }, { merge: true });
      }
    }

    // 4. Check and seed ops_state
    const opsStateRef = doc(db, 'ops_state', OPS_STATE_DOC_ID);
    const opsStateSnap = await getDoc(opsStateRef).catch(() => null);
    if (!opsStateSnap || !opsStateSnap.exists()) {
      await setDoc(opsStateRef, {
        id: OPS_STATE_DOC_ID,
        eighty_sixed: [],
        price_overrides: {},
        promos: [],
        auto_print_chits: true,
        auto_print_receipts: true,
        network: 'wifi',
        updated_at: new Date().toISOString(),
      }, { merge: true });
    }

    hasSeeded = true;
  } catch (err) {
    console.warn('Firestore initial data seed notice (running with resilient cache):', err);
  } finally {
    isSeeding = false;
  }
}

/**
 * Persist floor operations state (86'd items, price overrides, active promos)
 * directly to the Firebase Firestore `ops_state` collection.
 */
export async function syncOpsStateToFirestore(patch: Partial<OpsState>): Promise<void> {
  try {
    await ensureFirebaseAuth();
    const opsDocRef = doc(db, 'ops_state', OPS_STATE_DOC_ID);
    const dataToSave: Record<string, any> = {
      updated_at: new Date().toISOString(),
    };
    if (patch.eightySixed !== undefined) dataToSave.eighty_sixed = patch.eightySixed;
    if (patch.priceOverrides !== undefined) dataToSave.price_overrides = patch.priceOverrides;
    if (patch.promos !== undefined) dataToSave.promos = patch.promos;
    if (patch.autoPrintChits !== undefined) dataToSave.auto_print_chits = patch.autoPrintChits;
    if (patch.autoPrintReceipts !== undefined) dataToSave.auto_print_receipts = patch.autoPrintReceipts;
    if (patch.network !== undefined) dataToSave.network = patch.network;

    await setDoc(opsDocRef, dataToSave, { merge: true });
  } catch (err) {
    console.warn('Syncing ops state to Firestore failed:', err);
  }
}

/**
 * Persist KDS ticket creation or status change (bump, fire, priority)
 * to the Firebase Firestore `kds_tickets` collection.
 */
export async function saveKDSTicketToFirestore(ticket: KDSTicket): Promise<void> {
  try {
    await ensureFirebaseAuth();
    const ticketRef = doc(db, 'kds_tickets', ticket.id);
    await setDoc(ticketRef, {
      ...ticket,
      updated_at: new Date().toISOString(),
    }, { merge: true });
  } catch (err) {
    console.warn('Saving KDS ticket to Firestore failed:', err);
  }
}

/**
 * Persist POS order directly to the Firebase Firestore `pos_orders` collection.
 */
export async function savePOSOrderToFirestore(order: any): Promise<void> {
  try {
    await ensureFirebaseAuth();
    const orderId = order.id || `pos-${Date.now()}`;
    const orderRef = doc(db, 'pos_orders', orderId);
    await setDoc(orderRef, {
      ...order,
      id: orderId,
      created_at: order.createdAt ? new Date(order.createdAt).toISOString() : new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }, { merge: true });
  } catch (err) {
    console.warn('Saving POS order to Firestore failed:', err);
  }
}

/**
 * Persist inventory stock adjustment or reorder to Firestore `inventory_items`.
 */
export async function saveInventoryItemToFirestore(item: InventoryItem): Promise<void> {
  try {
    await ensureFirebaseAuth();
    const itemRef = doc(db, 'inventory_items', item.id);
    await setDoc(itemRef, {
      ...item,
      updated_at: new Date().toISOString(),
    }, { merge: true });
  } catch (err) {
    console.warn('Saving inventory item to Firestore failed:', err);
  }
}

/**
 * Persist an immutable audit trail entry to Firestore `audit_logs`.
 */
export async function saveAuditLogToFirestore(entry: AuditEntry): Promise<void> {
  try {
    await ensureFirebaseAuth();
    const logRef = doc(db, 'audit_logs', entry.id);
    await setDoc(logRef, {
      ...entry,
      created_at: new Date(entry.at).toISOString(),
    }, { merge: true });
  } catch (err) {
    console.warn('Saving audit log to Firestore failed:', err);
  }
}

/**
 * Persist a manager shift note / handover log to Firestore `shift_notes`.
 */
export async function saveShiftNoteToFirestore(note: ShiftNote): Promise<void> {
  try {
    await ensureFirebaseAuth();
    const noteRef = doc(db, 'shift_notes', note.id);
    await setDoc(noteRef, {
      ...note,
      created_at: new Date().toISOString(),
    }, { merge: true });
  } catch (err) {
    console.warn('Saving shift note to Firestore failed:', err);
  }
}

/**
 * Persist end of day daily sales / Z-report summary to Firestore `daily_sales`.
 */
export async function saveDailySalesToFirestore(salesData: any): Promise<void> {
  try {
    await ensureFirebaseAuth();
    const id = salesData.id || `sales-${Date.now()}`;
    const docRef = doc(db, 'daily_sales', id);
    await setDoc(docRef, {
      ...salesData,
      id,
      created_at: new Date().toISOString(),
    }, { merge: true });
  } catch (err) {
    console.warn('Saving daily sales to Firestore failed:', err);
  }
}
