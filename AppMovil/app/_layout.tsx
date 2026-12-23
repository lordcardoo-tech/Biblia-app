import React, { Suspense, useEffect, useState } from 'react';
import { Stack } from 'expo-router';
import { SQLiteProvider, useSQLiteContext } from 'expo-sqlite';
import { ActivityIndicator, StatusBar, View } from 'react-native';
import { NavigationBar } from 'expo-navigation-bar';
import { C } from '@/constants/theme';
import { asegurarContenidoActualizado, ensureDatabaseSchema } from '@/db/init';
import { importarFavoritosSemilla } from '@/data/importar-favoritos';
import { FontSizeProvider } from '@/contexts/font-size';
import { initNotificationHandler, getPrefEvangelio, getPrefRachas, scheduleBibleNotifications, scheduleStreakNotification } from '@/data/notifications';

initNotificationHandler();

/**
 * Borra la base copiada (si el contenido del asset es más nuevo) ANTES de que
 * `SQLiteProvider` la abra y copie. Sin este gate, instalaciones con la base
 * vieja seguirían viendo contenido viejo.
 */
function ContentGate({ children }: { children: React.ReactNode }) {
  const [listo, setListo] = useState(false);

  useEffect(() => {
    (async () => {
      await asegurarContenidoActualizado();
      setListo(true);
    })();
  }, []);

  if (!listo) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color={C.gold} />
      </View>
    );
  }

  return <>{children}</>;
}

function DatabaseInit({ children }: { children: React.ReactNode }) {
  const db = useSQLiteContext();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        await ensureDatabaseSchema(db);
        try {
          const reporte = await importarFavoritosSemilla(db);
          if (reporte && __DEV__) {
            console.log(
              `[fav] importados ${reporte.insertados} · existentes ${reporte.existentes} · ` +
                `omitidos ${reporte.omitidosLibro + reporte.omitidosVersiculos}`,
            );
          }
        } catch (e: unknown) {
          console.warn('[fav] importación falló:', e instanceof Error ? e.message : e);
        }
        const [ev, ra] = await Promise.all([getPrefEvangelio(), getPrefRachas()]);
        if (ev) scheduleBibleNotifications(db).catch((e: unknown) => console.warn('[notif]', e));
        if (ra) scheduleStreakNotification().catch((e: unknown) => console.warn('[notif]', e));
      } catch (e: unknown) {
        console.warn("Migration error:", e instanceof Error ? e.message : e);
      }
      setReady(true);
    })();
  }, [db]);

  if (!ready) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color={C.gold} />
      </View>
    );
  }

  return <>{children}</>;
}

export default function RootLayout() {
  useEffect(() => {
    NavigationBar.setHidden(true);
  }, []);

  return (
    <ContentGate>
      <Suspense fallback={<ActivityIndicator size="large" style={{ flex: 1 }} />}>
        <StatusBar hidden />
      <SQLiteProvider 
        databaseName="iglesia_digital.db" 
        assetSource={{ assetId: require('../assets/iglesia_digital.db') }}
        useSuspense
      >
        <DatabaseInit>
          <FontSizeProvider>
            <Stack>
              <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
              <Stack.Screen name="evangelio" options={{ headerShown: false }} />
              <Stack.Screen name="calendario" options={{ headerShown: false }} />
              <Stack.Screen name="favoritos" options={{ headerShown: false }} />
              <Stack.Screen name="test" options={{ headerShown: false }} />
              <Stack.Screen name="rosario/guia" options={{ headerShown: false }} />
              <Stack.Screen name="rosario/coronilla" options={{ headerShown: false }} />
              <Stack.Screen name="oraciones/index" options={{ headerShown: false }} />
              <Stack.Screen name="oraciones/[id]" options={{ headerShown: false }} />
              <Stack.Screen name="oraciones/jaculatorias" options={{ headerShown: false }} />
              <Stack.Screen name="oraciones/novena/index" options={{ headerShown: false }} />
              <Stack.Screen name="oraciones/novena/[id]" options={{ headerShown: false }} />
              <Stack.Screen name="ajustes" options={{ headerShown: false }} />
              <Stack.Screen name="santo/[id]" options={{ headerShown: false }} />
            </Stack>
          </FontSizeProvider>
        </DatabaseInit>
      </SQLiteProvider>
      </Suspense>
    </ContentGate>
  );
}