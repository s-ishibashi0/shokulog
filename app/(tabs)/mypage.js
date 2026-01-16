import { useFocusEffect } from "@react-navigation/native";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Platform,
  Text,
  TouchableOpacity,
  View
} from "react-native";
import { supabase } from "../../lib/supabase";

export default function MyPage() {
  const [posts, setPosts] = useState([]);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  // 🔥 プロフィール & 投稿の読み込み
  async function loadMyData() {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    const { data: profileData } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .single();

    const { data: postData } = await supabase
      .from("posts")
      .select("id, image_url, caption, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    setProfile(profileData);
    setPosts(postData || []);
    setLoading(false);
  }

  // 初回読み込み
  useEffect(() => {
    loadMyData();
  }, []);

  // 🔥 画面へ戻るたび自動リロード
  useFocusEffect(
    useCallback(() => {
      loadMyData();
    }, [])
  );

  // 🔥 投稿削除
  async function handleDelete(item) {
    console.log("削除対象の投稿:", item);
    
    // プラットフォーム別の確認ダイアログ
    let confirmed = false;
    
    if (Platform.OS === 'web') {
      confirmed = window.confirm("本当に削除しますか？");
    } else {
      // iOS/Android用
      await new Promise((resolve) => {
        Alert.alert("確認", "本当に削除しますか？", [
          { text: "キャンセル", style: "cancel", onPress: () => resolve(false) },
          { text: "削除する", style: "destructive", onPress: () => resolve(true) }
        ]);
      }).then(result => confirmed = result);
    }
    
    if (!confirmed) return;

    try {
      console.log("削除開始");
      console.log("画像URL:", item.image_url);
      
      // ストレージパス取得
      const path = item.image_url.split("posts/")[1];
      console.log("削除するパス:", path);

      // Storage 削除
      const { data: storageData, error: storageError } = await supabase.storage
        .from("posts")
        .remove([path]);
      
      console.log("ストレージ削除結果:", { storageData, storageError });

      // DB削除
      const { data: dbData, error: dbError } = await supabase
        .from("posts")
        .delete()
        .eq("id", item.id);
      
      console.log("DB削除結果:", { dbData, dbError });

      if (storageError) {
        console.error("ストレージ削除エラー:", storageError);
        alert("ストレージ削除エラー: " + storageError.message);
        return;
      }
      if (dbError) {
        console.error("DB削除エラー:", dbError);
        alert("DB削除エラー: " + dbError.message);
        return;
      }

      alert("削除しました");
      loadMyData();
    } catch (e) {
      alert("削除に失敗しました");
      console.error("削除エラー:", e);
    }
  }

  // 🔥 ログアウト
  async function handleLogout() {
    if (Platform.OS === 'web') {
      const confirmed = window.confirm("ログアウトしますか？");
      if (confirmed) {
        await supabase.auth.signOut();
        router.replace("/login");
      }
    } else {
      Alert.alert("確認", "ログアウトしますか？", [
        { text: "キャンセル", style: "cancel" },
        {
          text: "ログアウト",
          style: "destructive",
          onPress: async () => {
            await supabase.auth.signOut();
            router.replace("/login");
          },
        },
      ]);
    }
  }

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, padding: 16 }}>
      {/* プロフィール情報 */}
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          marginBottom: 20,
          gap: 12,
        }}
      >
        <Image
          source={{
            uri: profile?.avatar_url || "https://placehold.jp/80x80.png",
          }}
          style={{
            width: 60,
            height: 60,
            borderRadius: 30,
            backgroundColor: "#ddd",
          }}
        />
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 18, fontWeight: "bold" }}>
            {profile?.username || "名無しさん"}
          </Text>
          <Text style={{ color: "#666", marginTop: 4 }}>
            {profile?.bio || "自己紹介はまだありません"}
          </Text>
        </View>
        
        {/* ログアウトボタン */}
        <TouchableOpacity
          onPress={handleLogout}
          style={{
            paddingVertical: 8,
            paddingHorizontal: 12,
            backgroundColor: "#FF3B30",
            borderRadius: 6,
          }}
        >
          <Text style={{ color: "white", fontWeight: "bold", fontSize: 12 }}>
            ログアウト
          </Text>
        </TouchableOpacity>
      </View>

      <Text style={{ fontSize: 16, fontWeight: "bold", marginBottom: 8 }}>
        自分の投稿
      </Text>

      <FlatList
        data={posts}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <View
            style={{
              marginBottom: 16,
              backgroundColor: "#fff",
              borderRadius: 10,
              overflow: "hidden",
            }}
          >
            {/* 画像 */}
            <Image
              source={{ uri: item.image_url }}
              style={{ width: "100%", height: 200 }}
            />

            {/* 日付・キャプション */}
            <View style={{ padding: 8 }}>
              <Text style={{ fontSize: 12, color: "#666" }}>
                {new Date(item.created_at).toLocaleString("ja-JP", {
                  year: "numeric",
                  month: "2-digit",
                  day: "2-digit",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </Text>
              {item.caption ? (
                <Text style={{ marginTop: 4 }}>{item.caption}</Text>
              ) : null}
            </View>

            {/* 🔥 編集・削除ボタン */}
            <View
              style={{
                flexDirection: "row",
                justifyContent: "flex-end",
                padding: 8,
                gap: 12,
              }}
            >
              {/* 編集 */}
              <TouchableOpacity
                onPress={() => router.push(`/post/edit?id=${item.id}`)}
                style={{
                  paddingVertical: 6,
                  paddingHorizontal: 12,
                  backgroundColor: "#007AFF",
                  borderRadius: 6,
                }}
              >
                <Text style={{ color: "white", fontWeight: "bold" }}>編集</Text>
              </TouchableOpacity>

              {/* 削除 */}
              <TouchableOpacity
                onPress={() => handleDelete(item)}
                style={{
                  paddingVertical: 6,
                  paddingHorizontal: 12,
                  backgroundColor: "#FF3B30",
                  borderRadius: 6,
                }}
              >
                <Text style={{ color: "white", fontWeight: "bold" }}>削除</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      />
    </View>
  );
}