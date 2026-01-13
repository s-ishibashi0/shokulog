import { useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import {
    ActivityIndicator,
    FlatList,
    Image,
    Text,
    View,
} from "react-native";
import { supabase } from "../../lib/supabase";

export default function UserProfile() {
  const { id } = useLocalSearchParams(); // ← URLの user_id
  const [profile, setProfile] = useState(null);
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);

  // 相手のプロフィール + 投稿を取得
  async function loadUserData() {
    const { data: profileData } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", id)
      .single();

    const { data: postData } = await supabase
      .from("posts")
      .select("id, image_url, caption, created_at")
      .eq("user_id", id)
      .order("created_at", { ascending: false });

    setProfile(profileData);
    setPosts(postData || []);
    setLoading(false);
  }

  useEffect(() => {
    loadUserData();
  }, []);

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, padding: 16 }}>
      {/* プロフィール */}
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
          }}
        />
        <View>
          <Text style={{ fontSize: 18, fontWeight: "bold" }}>
            {profile?.username || "ユーザー"}
          </Text>
          <Text style={{ color: "#666" }}>
            {profile?.bio || "自己紹介なし"}
          </Text>
        </View>
      </View>

      {/* 投稿一覧 */}
      <Text style={{ fontSize: 16, fontWeight: "bold", marginBottom: 10 }}>
        投稿一覧
      </Text>

      <FlatList
        data={posts}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <View
            style={{
              marginBottom: 14,
              backgroundColor: "#fff",
              borderRadius: 10,
              overflow: "hidden",
            }}
          >
            <Image
              source={{ uri: item.image_url }}
              style={{ width: "100%", height: 200 }}
            />
            <View style={{ padding: 8 }}>
              <Text style={{ fontSize: 12, color: "#666" }}>
                {new Date(item.created_at).toLocaleString()}
              </Text>
              {item.caption ? (
                <Text style={{ marginTop: 4 }}>{item.caption}</Text>
              ) : null}
            </View>
          </View>
        )}
        ListEmptyComponent={
          <Text style={{ color: "#666" }}>投稿はありません</Text>
        }
      />
    </View>
  );
}
