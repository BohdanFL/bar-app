import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createJSONStorage, persist } from 'zustand/middleware';
import { auth } from '../Firebase/firebaseConfig';
import useBarStore from '.';

const MAX_LOCAL_GUEST_ORDERS = 100;

const normalizeRoomEmail = (email) => {
    const clean = (email || '').trim().toLowerCase();
    if (!clean) return '';
    return clean.includes('@') ? clean : `${clean}@barapp.com`;
};

const useSessionStore = create(
    persist(
        (set) => ({
            guestSessionActive: false,
            guestUsername: '',
            barmanEmail: '',
            lastGuestSession: null,
            localGuestOrders: [],
            barmanSessionActive: false,
            barmanFullEmail: '',

            addLocalGuestOrder: (order, barmanEmail) => {
                if (!order) return;
                const room = normalizeRoomEmail(barmanEmail);
                const entry = {
                    ...order,
                    _room: room,
                    _savedAt: Date.now(),
                };
                set((state) => {
                    const prev = Array.isArray(state.localGuestOrders)
                        ? state.localGuestOrders
                        : [];
                    const filtered = prev.filter(
                        (item) => String(item.id) !== String(entry.id)
                    );
                    return {
                        localGuestOrders: [entry, ...filtered].slice(
                            0,
                            MAX_LOCAL_GUEST_ORDERS
                        ),
                    };
                });
            },

            removeLocalGuestOrder: (orderId) => {
                set((state) => ({
                    localGuestOrders: (state.localGuestOrders || []).filter(
                        (item) => String(item.id) !== String(orderId)
                    ),
                }));
            },

            setGuestSession: (username, email) => {
                const cleanUsername = (username || '').trim();
                const cleanRoom = (email || '').trim();

                set((state) => ({
                    guestSessionActive: true,
                    guestUsername: cleanUsername,
                    barmanEmail: cleanRoom,
                    lastGuestSession:
                        cleanUsername && cleanRoom
                            ? {
                                  username: cleanUsername,
                                  room: cleanRoom,
                                  lastUsedAt: Date.now(),
                              }
                            : state.lastGuestSession,
                }));
            },

            clearLastGuestSession: () => {
                set({ lastGuestSession: null });
            },

            clearGuest: () => {
                set({
                    guestSessionActive: false,
                    guestUsername: '',
                    barmanEmail: '',
                });
                useBarStore.getState().clearGuestCurrentOrderIndex();
            },
            setBarmanSession: (email) =>
                set({ barmanSessionActive: true, barmanFullEmail: email }),
            signOutBarman: async () => {
                try {
                    await auth.signOut();
                    set({ barmanSessionActive: false, barmanFullEmail: '' });
                } catch (error) {
                    console.error('Error signing out:', error);
                }
            },
        }),
        {
            name: 'session-storage',
            storage: {
                getItem: async (name) => {
                    const value = await AsyncStorage.getItem(name);
                    return value ? JSON.parse(value) : null;
                },
                setItem: async (name, value) => {
                    await AsyncStorage.setItem(name, JSON.stringify(value));
                },
                removeItem: async (name) => {
                    await AsyncStorage.removeItem(name);
                },
            },
        }
    )
);

export default useSessionStore;
