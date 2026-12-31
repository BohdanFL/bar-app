import { useEffect, useRef } from "react";
import { ActivityIndicator, View } from "react-native";
import { Slot } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { useFonts } from "expo-font";
import { Audio } from "expo-av";
import useBarStore from "../state";
import useSessionStore from "../state/sessionStore";

const ColorPalette = require("../assets/color_palette.json");

SplashScreen.preventAutoHideAsync();

const musicTracks = [
  // require("../assets/music/jazz-1.mp3"),
  // require("../assets/music/jazz-2.mp3"),
  // require("../assets/music/jazz-3.mp3"),
  // require("../assets/music/jazz-4.mp3"),
];

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    "KyivTypeTitling-Bold": require("../assets/fonts/KyivTypeTitling-Bold.ttf"),
    "KyivTypeSerif-Heavy": require("../assets/fonts/KyivTypeSerif-Heavy.ttf"),
    "KyivTypeSerif-Medium": require("../assets/fonts/KyivTypeSerif-Medium.ttf"),
  });

  const { guestSessionActive, guestUsername, barmanEmail } = useSessionStore();
  const { setGuest } = useBarStore();

  useEffect(() => {
    if (guestSessionActive && barmanEmail) {
      setGuest(guestUsername, barmanEmail);
    }
  }, [guestSessionActive, guestUsername, barmanEmail]);

  useEffect(() => {
    if (fontsLoaded) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded]);

  const soundRef = useRef(null);

  useEffect(() => {
    let isMounted = true;

    const playRandomTrack = async () => {
      if (soundRef.current) {
        await soundRef.current.unloadAsync();
        soundRef.current = null;
      }

      const randomIndex = Math.floor(Math.random() * musicTracks.length);

      if (!isMounted) return;

      const { sound } = await Audio.Sound.createAsync(
        musicTracks[randomIndex],
        { shouldPlay: true, isLooping: false }
      );

      soundRef.current = sound;

      sound.setOnPlaybackStatusUpdate(async (status) => {
        if (status.didJustFinish && !status.isLooping) {
          if (isMounted) {
            playRandomTrack();
          }
        }
      });

      await sound.playAsync();
    };

    // playRandomTrack();

    return () => {
      isMounted = false;
      if (soundRef.current) {
        soundRef.current.stopAsync();
        soundRef.current.unloadAsync();
        soundRef.current = null;
      }
    };
  }, []);

  if (!fontsLoaded) {
    return (
      <View
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: ColorPalette.main.background_modalButtons,
        }}
      >
        <ActivityIndicator size="large" color="#ffffff" />
      </View>
    );
  }

  return <Slot />;
}
