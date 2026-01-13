import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
    ActivityIndicator,
    FlatList,
    Image,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";
import { supabase } from "../../lib/supabase";

export default function PostDetail() {
  const { id } = useLocalSearchParams(); // /post/[id]
  const router = useRouter();

  const [post, setPost] = useState(null);
  const [comments, setComments] = useState([]);
  const [newComment, setNewComment] = useState("");
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState(null);

  useEffect(() => {
    loadUser();
    fetchPostAndComments();
  }, [id]);

  async function loadUser() {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) setUserId(user.id);
  }

  async function fetchPostAndComments() {
    if (!id) return;

    const { data: postData, error: postError } = await supabase
      .from("posts")
      .select(`
        id,
        image_url,
        caption,
        created_at,
        profiles (
          username,
          avatar_url
        ),
        likes ( user_id )
      `)
      .eq("id", id)
      .single();

    if (postError) {
      console.log(postError);
      return;
    }

    const { data: commentData, error: commentError } = await supabase
      .from("comments")
      .select(`
        id,
        content,
        created_at,
        profiles (
          username,
          avatar_url
        )
      `)
      .eq("post_id", id)
      .order("created_at", { ascending: true });

    if (commentError) {
      console.log(commentError);
      return;
    }

    setPost(postData);
    setComments(commentData);
    setLoading(false);
  }

  async function handleAddComment() {
    if (!newComment.trim()) return;

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      alert("ログインが必要です");
      return;
    }

    const { error } = await supabase.from("comments").insert({
      user_id: user.id,
      post_id: id,
      content: newComment.trim(),
    });

    if (error) {
      console.log(error);
      return;
    }

    setNewComment("");
    fetchPostAndComments();
  }

  if (loading || !post) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  const likeCount = post.likes?.length ?? 0;

  return (
    <View style={{ flex: 1 }}>
      {/* 上部：投稿内容 */}
      <View
        style={{
          padding: 12,
          borderBottomWidth: 1,
          borderColor: "#eee",
        }}
      >
        <TouchableOpacity onPress={() => router.back()}>
          <Text style={{ color: "#007AFF", marginBottom: 8 }}>〈 戻る</Text>
        </TouchableOpacity>

        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Image
            source={{
              uri:
                post.profiles?.avatar_url ||
                "https://placehold.jp/80x80.png",
            }}
            style={{
              width: 40,
              height: 40,
              borderRadius: 20,
              backgroundColor: "#ddd",
            }}
          />
          <Text style={{ fontSize: 16, fontWeight: "bold" }}>
            {post.profiles?.username ?? "名無しさん"}
          </Text>
        </View>

        <Image
          source={{ uri: post.image_url }}
          style={{
            width: "100%",
            height: 300,
            marginTop: 12,
            borderRadius: 10,
          }}
          resizeMode="cover"
        />

        <Text style={{ marginTop: 8, fontSize: 14 }}>
          {post.caption || ""}
        </Text>
        <Text style={{ fontSize: 12, color: "#555", marginTop: 4 }}>
          {new Date(post.created_at).toLocaleString()}
        </Text>

        <Text style={{ marginTop: 4, fontWeight: "bold" }}>
          {likeCount}件のいいね
        </Text>
      </View>

      {/* コメント一覧 */}
      <FlatList
        data={comments}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <View
            style={{
              flexDirection: "row",
              padding: 10,
              borderBottomWidth: 1,
              borderColor: "#f0f0f0",
              gap: 8,
            }}
          >
            <Image
              source={{
                uri:
                  item.profiles?.avatar_url ||
                  "https://placehold.jp/60x60.png",
              }}
              style={{
                width: 32,
                height: 32,
                borderRadius: 16,
                backgroundColor: "#ddd",
              }}
            />
            <View style={{ flex: 1 }}>
              <Text style={{ fontWeight: "bold" }}>
                {item.profiles?.username ?? "名無しさん"}
              </Text>
              <Text>{item.content}</Text>
              <Text style={{ fontSize: 10, color: "#777", marginTop: 2 }}>
                {new Date(item.created_at).toLocaleString()}
              </Text>
            </View>
          </View>
        )}
        ListEmptyComponent={
          <Text style={{ padding: 12, color: "#666" }}>
            まだコメントはありません
          </Text>
        }
        style={{ flex: 1 }}
      />

      {/* コメント入力欄 */}
      <View
        style={{
          flexDirection: "row",
          padding: 8,
          borderTopWidth: 1,
          borderColor: "#ddd",
          alignItems: "center",
          gap: 8,
        }}
      >
        <TextInput
          value={newComment}
          onChangeText={setNewComment}
          placeholder="コメントを入力…"
          style={{
            flex: 1,
            borderWidth: 1,
            borderColor: "#ccc",
            borderRadius: 20,
            paddingHorizontal: 12,
            paddingVertical: 6,
            fontSize: 14,
          }}
        />
        <TouchableOpacity onPress={handleAddComment}>
          <Text style={{ color: "#007AFF", fontWeight: "bold" }}>送信</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}
