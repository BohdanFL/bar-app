import { create } from 'zustand';
import {
    collection,
    getDocs,
    doc,
    setDoc,
    updateDoc,
    deleteDoc,
    getDoc,
    query,
    where,
    onSnapshot,
    writeBatch,
} from 'firebase/firestore';
import {
    ref as storageRef,
    uploadBytes,
    getDownloadURL,
    deleteObject,
} from 'firebase/storage';
import { getAuth } from 'firebase/auth';
import { firestore, storage } from '../Firebase/firebaseConfig';
import { calculateDrinkInfo } from '../utils/drinkPricing';
import { isDrinkVisibleToGuest } from '../utils/menuAvailability';

const HIDDEN_ROOMS = new Set([
    'barbarossa@barapp.com',
    'baryuliia@barapp.com',
    'yuliia@barapp.com',
]);

const COLLECTIONS = {
    menu: 'menu',
    orders: 'orders',
    storage: 'storage',
};

const getUserPath = (barmanEmail) => {
    if (barmanEmail) {
        return `bars/${barmanEmail.toLowerCase()}`;
    }

    const auth = getAuth();
    const user = auth.currentUser;
    if (!user) throw new Error('User is not authorized!');
    return `bars/${user.email.toLowerCase()}`;
};

const getCollection = (name, userPath) => {
    if (!userPath) throw new Error('getCollection: userPath is undefined');
    return collection(firestore, `${userPath}/${name}`);
};

// filters = [{ field: 'visible', op: '==', value: true }]
const loadCollection = async (name, userPath, filters = []) => {
    let ref = getCollection(name, userPath);

    if (filters.length > 0) {
        const whereConditions = filters.map((f) =>
            where(f.field, f.op, f.value)
        );
        ref = query(ref, ...whereConditions);
    }

    const querySnapshot = await getDocs(ref);
    return querySnapshot.docs.map((doc) => ({ ...doc.data(), id: doc.id }));
};

const useBarStore = create((set, get) => ({
    rooms: [],
    menu: [],
    orders: [],
    guestOrders: [],
    storage: [],
    sessions: [],
    areRoomsLoaded: false,
    isMenuLoaded: false,
    isOrdersLoaded: false,
    isGuestOrdersLoaded: false,
    guestOrdersError: null,
    guestOrdersMode: 'live',
    isStorageLoaded: false,
    isSessionsLoaded: false,
    guestCurrentOrderIndex: 0,
    guestUsername: '',
    barmanEmail: '',
    barmanSessionActive: false,

    setGuest: (guestUsername, barmanUsername) => {
        if (!barmanUsername) {
            set({ guestUsername: guestUsername || '', barmanEmail: '' });
            return;
        }
        const normalizedEmail = barmanUsername.includes('@')
            ? barmanUsername
            : `${barmanUsername}@barapp.com`;
        const prevEmail = get().barmanEmail;
        const roomChanged =
            prevEmail &&
            prevEmail.toLowerCase() !== normalizedEmail.toLowerCase();

        set({
            guestUsername: guestUsername || '',
            barmanEmail: normalizedEmail,
            ...(roomChanged
                ? {
                      menu: [],
                      storage: [],
                      guestOrders: [],
                      isMenuLoaded: false,
                      isStorageLoaded: false,
                      isGuestOrdersLoaded: false,
                      guestOrdersError: null,
                      guestOrdersMode: 'live',
                  }
                : {}),
        });
    },

    setGuestCurrentOrderIndex: (index) => {
        set({
            guestCurrentOrderIndex: index,
        });
    },

    clearGuestCurrentOrderIndex: () => {
        set({
            guestCurrentOrderIndex: 0,
        });
    },

    subscribeToMenu: (guestRequest = false) => {
        try {
            const { barmanEmail } = get();
            if (guestRequest && !barmanEmail) return () => {};
            const userPath = getUserPath(guestRequest ? barmanEmail : '');
            const q = getCollection(COLLECTIONS.menu, userPath);
            const unsubscribe = onSnapshot(
                q,
                (snapshot) => {
                    let menu = snapshot.docs.map((d) => ({
                        ...d.data(),
                        id: d.id,
                    }));
                    if (guestRequest) {
                        menu = menu.filter((i) => i.activeForOrder !== false);
                    }
                    set({ menu, isMenuLoaded: true });
                },
                (err) => {
                    console.error('Failed to subscribe to menu:', err);
                    set({ isMenuLoaded: true });
                }
            );
            return unsubscribe;
        } catch (e) {
            console.error('Failed to start menu subscription:', e);
            return () => {};
        }
    },

    subscribeToStorage: (guestRequest = false) => {
        try {
            const { barmanEmail } = get();
            if (guestRequest && !barmanEmail) return () => {};
            const userPath = getUserPath(guestRequest ? barmanEmail : '');
            const q = getCollection(COLLECTIONS.storage, userPath);
            const unsubscribe = onSnapshot(
                q,
                (snapshot) => {
                    const storage = snapshot.docs.map((d) => ({
                        ...d.data(),
                        id: d.id,
                    }));
                    set({ storage, isStorageLoaded: true });
                },
                (err) => {
                    console.error('Failed to subscribe to storage:', err);
                    set({ isStorageLoaded: true });
                }
            );
            return unsubscribe;
        } catch (e) {
            console.error('Failed to start storage subscription:', e);
            return () => {};
        }
    },

    finishPartySession: async (sessionSummary) => {
        const currentOrders = get().orders;
        if (!currentOrders || currentOrders.length === 0) return;

        try {
            const userPath = getUserPath('');
            const ordersCol = getCollection(COLLECTIONS.orders, userPath);
            const sessionRef = doc(ordersCol);
            await setDoc(sessionRef, {
                ...sessionSummary,
                type: 'party_session',
                endedAt: Date.now(),
                orders: currentOrders,
            });

            await Promise.all(
                currentOrders.map((order) =>
                    deleteDoc(doc(ordersCol, order.id.toString()))
                )
            );
        } catch (e) {
            console.error('Failed to finish party session:', e);
        }
    },

    removeSession: async (id) => {
        try {
            await deleteDoc(
                doc(
                    getCollection(COLLECTIONS.orders, getUserPath('')),
                    id.toString()
                )
            );
        } catch (e) {
            console.error('Failed to remove session:', e);
        }
    },

    fetchRooms: async () => {
        try {
            const barsCollection = collection(firestore, 'bars');
            const querySnapshot = await getDocs(barsCollection);
            const visibleBarDocs = querySnapshot.docs.filter(
                (barDoc) => !HIDDEN_ROOMS.has(barDoc.id.toLowerCase())
            );
            const roomsWithCounts = await Promise.all(
                visibleBarDocs.map(async (barDoc) => {
                    try {
                        const [menuSnap, storageSnap] = await Promise.all([
                            getDocs(
                                collection(
                                    firestore,
                                    `bars/${barDoc.id}/menu`
                                )
                            ),
                            getDocs(
                                collection(
                                    firestore,
                                    `bars/${barDoc.id}/storage`
                                )
                            ),
                        ]);
                        const roomStorage = storageSnap.docs.map((d) => ({
                            ...d.data(),
                            id: d.id,
                        }));
                        const availableMenuCount = menuSnap.docs.filter((d) => {
                            const drink = { ...d.data(), id: d.id };
                            const info = calculateDrinkInfo(drink, roomStorage);
                            return isDrinkVisibleToGuest(drink, info);
                        }).length;
                        return {
                            ...barDoc.data(),
                            id: barDoc.id,
                            menuCount: availableMenuCount,
                            totalMenuCount: menuSnap.docs.length,
                        };
                    } catch (err) {
                        console.warn(
                            'Failed to load room menu/storage:',
                            barDoc.id,
                            err
                        );
                        return {
                            ...barDoc.data(),
                            id: barDoc.id,
                            menuCount: 0,
                            totalMenuCount: 0,
                        };
                    }
                })
            );

            const visibleRooms = roomsWithCounts
                .filter((room) => room.totalMenuCount >= 1)
                .sort(
                    (a, b) =>
                        b.menuCount - a.menuCount ||
                        b.totalMenuCount - a.totalMenuCount
                );

            set({
                rooms: visibleRooms,
                areRoomsLoaded: true,
            });
        } catch (e) {
            console.error('Failed to fetch rooms:', e);
        }
    },

    addMenuItem: async (item) => {
        try {
            let downloadURL = '';
            let storagePath = '';
            if (item.image) {
                const imageUri = item.image;
                const response = await fetch(imageUri);
                const blob = await response.blob();

                const imageName = `${Date.now()}_${Math.random()
                    .toString(36)
                    .substring(7)}.jpg`;
                storagePath = `${getUserPath('')}/menu_images/${imageName}`;
                const imageRef = storageRef(storage, storagePath);

                await uploadBytes(imageRef, blob);
                downloadURL = await getDownloadURL(imageRef);
            }

            const finalItem = {
                ...item,
                image: downloadURL,
                imagePath: storagePath,
            };

            const docRef = doc(
                getCollection(COLLECTIONS.menu, getUserPath(''))
            );
            await setDoc(docRef, finalItem);

            set((state) => ({
                menu: [...state.menu, { ...finalItem, id: docRef.id }],
            }));
        } catch (error) {
            console.error(error);
        }
    },

    clearAll: () => {
        set({
            rooms: [],
            menu: [],
            orders: [],
            storage: [],
            areRoomsLoaded: false,
            isMenuLoaded: false,
            isOrdersLoaded: false,
            isStorageLoaded: false,

            guestUsername: '',
            barmanEmail: '',
        });
    },

    clearMenu: () => {
        set(() => ({
            menu: [],
            isMenuLoaded: false,
        }));
    },

    updateMenuItem: async (id, newData) => {
        try {
            const itemRef = doc(
                getCollection(COLLECTIONS.menu, getUserPath('')),
                id.toString()
            );
            const itemSnap = await getDoc(itemRef);
            if (!itemSnap.exists()) return;

            const oldData = itemSnap.data();
            let downloadURL = oldData.image ?? '';
            let storagePath = oldData.imagePath ?? '';

            const isRemovedImage =
                (newData.image === null || newData.image === '') &&
                !!oldData.imagePath;

            const isNewLocalImage =
                typeof newData.image === 'string' &&
                (newData.image.startsWith('file://') ||
                    newData.image.startsWith('data:') ||
                    newData.image.startsWith('blob:'));

            if (isRemovedImage) {
                try {
                    const oldImageRef = storageRef(storage, oldData.imagePath);
                    await deleteObject(oldImageRef);
                } catch (err) {
                    console.warn('Не вдалося видалити старе зображення:', err);
                }
                downloadURL = '';
                storagePath = '';
            } else if (isNewLocalImage) {
                if (oldData.imagePath) {
                    try {
                        const oldImageRef = storageRef(
                            storage,
                            oldData.imagePath
                        );
                        await deleteObject(oldImageRef);
                    } catch (err) {
                        console.warn(
                            'Не вдалося видалити старе зображення:',
                            err
                        );
                    }
                }

                const response = await fetch(newData.image);
                const blob = await response.blob();

                const imageName = `${Date.now()}_${Math.random()
                    .toString(36)
                    .substring(7)}.jpg`;
                storagePath = `${getUserPath('')}/menu_images/${imageName}`;
                const imageRef = storageRef(storage, storagePath);

                await uploadBytes(imageRef, blob);
                downloadURL = await getDownloadURL(imageRef);
            }

            const finalData = {
                ...newData,
                image: downloadURL,
                imagePath: storagePath,
            };

            await updateDoc(itemRef, finalData);
            set((state) => ({
                menu: state.menu.map((item) =>
                    item.id === id ? { ...item, ...finalData } : item
                ),
            }));
        } catch (error) {
            console.error(error);
        }
    },

    batchUpdateMenuVisibility: async (changes = []) => {
        if (!Array.isArray(changes) || changes.length === 0) {
            return { ok: true };
        }

        const CHUNK_SIZE = 450;
        try {
            const menuCol = getCollection(COLLECTIONS.menu, getUserPath(''));

            for (let i = 0; i < changes.length; i += CHUNK_SIZE) {
                const chunk = changes.slice(i, i + CHUNK_SIZE);
                const batch = writeBatch(firestore);
                for (const change of chunk) {
                    const itemRef = doc(menuCol, String(change.id));
                    batch.update(itemRef, {
                        activeForOrder: Boolean(change.activeForOrder),
                    });
                }
                await batch.commit();
            }

            const changeMap = new Map(
                changes.map((c) => [String(c.id), Boolean(c.activeForOrder)])
            );
            set((state) => ({
                menu: state.menu.map((item) => {
                    const key = String(item.id);
                    if (!changeMap.has(key)) return item;
                    return { ...item, activeForOrder: changeMap.get(key) };
                }),
            }));

            return { ok: true };
        } catch (error) {
            console.error('Failed to batch update menu visibility:', error);
            return {
                ok: false,
                error: 'Не вдалося зберегти зміни. Перевірте з’єднання та спробуйте ще раз.',
            };
        }
    },

    removeMenuItem: async (id) => {
        const itemRef = doc(
            getCollection(COLLECTIONS.menu, getUserPath('')),
            id.toString()
        );
        const itemSnap = await getDoc(itemRef);
        if (!itemSnap.exists()) return;

        const itemData = itemSnap.data();
        if (itemData.imagePath) {
            const imageRef = storageRef(storage, itemData.imagePath);
            try {
                await deleteObject(imageRef);
            } catch (error) {
                console.error(error);
            }
        }
        await deleteDoc(itemRef);
        set((state) => ({
            menu: state.menu.filter((item) => item.id !== id),
        }));
    },

    addOrder: async (item, barmanEmailOverride) => {
        const rawEmail = barmanEmailOverride || get().barmanEmail;
        if (!rawEmail) return null;
        const normalizedEmail = rawEmail.includes('@')
            ? rawEmail
            : `${rawEmail}@barapp.com`;
        try {
            const docRef = doc(
                getCollection(COLLECTIONS.orders, getUserPath(normalizedEmail))
            );
            await setDoc(docRef, item);
            return docRef.id;
        } catch (e) {
            console.error(e);
            return null;
        }
    },

    subscribeToGuestOrders: (barmanEmailOverride, guestUsernameOverride) => {
        const state = get();
        const rawEmail = barmanEmailOverride || state.barmanEmail;
        const username = guestUsernameOverride || state.guestUsername;
        if (!rawEmail || !username) {
            return () => {};
        }
        const normalizedEmail = rawEmail.includes('@')
            ? rawEmail
            : `${rawEmail}@barapp.com`;

        const q = query(
            getCollection(COLLECTIONS.orders, getUserPath(normalizedEmail)),
            where('clientName', '==', username)
        );

        const unsubscribe = onSnapshot(
            q,
            (snapshot) => {
                const guestOrders = snapshot.docs
                    .map((d) => ({ ...d.data(), id: d.id }))
                    .sort((a, b) => {
                        const dateA = new Date(`${a.date} ${a.time}`);
                        const dateB = new Date(`${b.date} ${b.time}`);
                        return dateB - dateA;
                    });
                set({
                    guestOrders,
                    isGuestOrdersLoaded: true,
                    guestOrdersError: null,
                    guestOrdersMode: 'live',
                });
            },
            (err) => {
                const isPermissionDenied =
                    err?.code === 'permission-denied' ||
                    /missing or insufficient permissions/i.test(
                        err?.message || ''
                    );
                if (isPermissionDenied) {
                    console.warn(
                        'Guest orders subscription denied by Firestore rules; falling back to local history.'
                    );
                    set({
                        guestOrders: [],
                        isGuestOrdersLoaded: true,
                        guestOrdersError: null,
                        guestOrdersMode: 'local',
                    });
                    return;
                }
                console.error('Failed to subscribe to guest orders:', err);
                set({
                    isGuestOrdersLoaded: true,
                    guestOrdersError:
                        'Не вдалося завантажити ваші замовлення. Спробуйте оновити сторінку.',
                });
            }
        );

        return unsubscribe;
    },

    cancelGuestOrder: async (id) => {
        const { barmanEmail } = get();
        if (!barmanEmail) return;
        try {
            await deleteDoc(
                doc(
                    getCollection(COLLECTIONS.orders, getUserPath(barmanEmail)),
                    id.toString()
                )
            );
            set((state) => ({
                guestOrders: state.guestOrders.filter((item) => item.id !== id),
            }));
            return true;
        } catch (e) {
            console.error('Failed to cancel guest order:', e);
            return false;
        }
    },

    removeOrder: async (id) => {
        await deleteDoc(
            doc(
                getCollection(COLLECTIONS.orders, getUserPath('')),
                id.toString()
            )
        );
        set((state) => ({
            orders: state.orders.filter((item) => item.id !== id),
        }));
    },

    subscribeToBarmanOrders: () => {
        try {
            const q = getCollection(COLLECTIONS.orders, getUserPath(''));
            const unsubscribe = onSnapshot(
                q,
                (snapshot) => {
                    const allDocs = snapshot.docs.map((d) => ({
                        ...d.data(),
                        id: d.id,
                    }));
                    const orders = allDocs.filter(
                        (d) => d.type !== 'party_session'
                    );
                    const sessions = allDocs
                        .filter((d) => d.type === 'party_session')
                        .sort((a, b) => (b.endedAt || 0) - (a.endedAt || 0));
                    set({
                        orders,
                        sessions,
                        isOrdersLoaded: true,
                        isSessionsLoaded: true,
                    });
                },
                (err) => {
                    console.error('Failed to subscribe to barman orders:', err);
                    set({ isOrdersLoaded: true, isSessionsLoaded: true });
                }
            );
            return unsubscribe;
        } catch (e) {
            console.error('Failed to start barman orders subscription:', e);
            return () => {};
        }
    },

    updateOrderStatus: async (id, status) => {
        const archieved = status === 'ready' || status === 'cancelled';
        try {
            await updateDoc(
                doc(
                    getCollection(COLLECTIONS.orders, getUserPath('')),
                    id.toString()
                ),
                {
                    status,
                    archieved,
                }
            );
            set((state) => ({
                orders: state.orders.map((item) =>
                    item.id === id ? { ...item, status, archieved } : item
                ),
            }));
        } catch (e) {
            console.error('Failed to update order status:', e);
        }
    },

    addStorageItem: async (item) => {
        const docRef = doc(getCollection(COLLECTIONS.storage, getUserPath('')));
        await setDoc(docRef, item);
        set((state) => ({
            storage: [...state.storage, { id: docRef.id, ...item }],
        }));
    },

    updateStorageItem: async (id, newData) => {
        await updateDoc(
            doc(
                getCollection(COLLECTIONS.storage, getUserPath('')),
                id.toString()
            ),
            newData
        );
        set((state) => ({
            storage: state.storage.map((item) =>
                item.id === id ? { ...item, ...newData } : item
            ),
        }));
    },

    removeStorageItem: async (id) => {
        await deleteDoc(
            doc(
                getCollection(COLLECTIONS.storage, getUserPath('')),
                id.toString()
            )
        );
        set((state) => ({
            storage: state.storage.filter((item) => item.id !== id),
        }));
    },
}));

export default useBarStore;
