import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    FlatList,
    Image,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";
import { supabase } from "../../lib/supabase";

export default function PostDetail() {
  const { id } = useLocalSearchParams(); // ← URL から post_id を取得
  const [post, setPost] = useState(null);
  const [userId, setUserId] = useState(null);
  const [commentText, setCommentText] = useState("");
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  // 現在ログインしているユーザー
  async function loadUser() {
    const { data: { user } } = await supabase.auth.getUser();
    if (user) setUserId(user.id);
  }

  // 投稿の詳細 + コメント + いいね情報
  async function fetchPost() {
    const { data, error } = await supabase
      .from("posts")
      .select(`
        id,
        image_url,
        caption,
        created_at,
        user_id,
        profiles ( username, avatar_url ),
        likes ( user_id ),
        comments (
          id,
          content,
          created_at,
          user_id,
          profiles ( username, avatar_url ),
          comment_likes ( user_id )
        )
      `)
      .eq("id", id)
      .single();

    if (error) {
      console.log("❌ fetchPost error:", error);
      return;
    }

    setPost(data);
    setLoading(false);
  }

  useEffect(() => {
    loadUser();
    fetchPost();
  }, []);

  // いいね ON/OFF
  async function toggleLike() {
    if (!userId) return;

    const alreadyLiked = post.likes?.some((l) => l.user_id === userId);

    if (alreadyLiked) {
      await supabase.from("likes").delete().eq("user_id", userId).eq("post_id", id);
    } else {
      await supabase.from("likes").insert({ user_id: userId, post_id: id });
    }

    fetchPost();
  }

  // コメントにいいね
  async function toggleCommentLike(commentId) {
    if (!userId) return;

    const { data: exists } = await supabase
      .from("comment_likes")
      .select("id")
      .eq("comment_id", commentId)
      .eq("user_id", userId)
      .maybeSingle();

    if (exists) {
      await supabase.from("comment_likes")
        .delete()
        .eq("comment_id", commentId)
        .eq("user_id", userId);
    } else {
      await supabase.from("comment_likes").insert({
        user_id: userId,
        comment_id: commentId,
      });
    }

    fetchPost();
  }

  // コメント追加
  async function addComment() {
    if (!commentText.trim()) return;

    const { data: { user } } = await supabase.auth.getUser();

    await supabase.from("comments").insert({
      user_id: user.id,
      post_id: id,
      content: commentText.trim(),
    });

    setCommentText("");
    fetchPost();
  }

  // 投稿削除
  async function deletePost() {
    Alert.alert("削除しますか？", "この投稿は元に戻せません。", [
      { text: "キャンセル", style: "cancel" },
      {
        text: "削除する",
        style: "destructive",
        onPress: async () => {
          await supabase.from("posts").delete().eq("id", id);
          router.replace("/(tabs)/mypage");
        },
      },
    ]);
  }

  if (loading || !post) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  const likeCount = post.likes?.length ?? 0;
  const isLiked = post.likes?.some((l) => l.user_id === userId);

  const isMine = post.user_id === userId;

  return (
    <View style={{ flex: 1 }}>
      <FlatList
        data={post.comments}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={
          <View>
            {/* 投稿者情報 */}
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                padding: 12,
                gap: 10,
              }}
            >
              <Image
                source={{
                  uri: post.profiles?.avatar_url || "https://placehold.jp/80x80.png",
                }}
                style={{ width: 45, height: 45, borderRadius: 22 }}
              />
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 16, fontWeight: "bold" }}>
                  {post.profiles?.username}
                </Text>
                <Text style={{ color: "#666" }}>
                  {new Date(post.created_at).toLocaleDateString()}
                </Text>
              </View>

              {/* 自分の投稿なら 編集・削除 */}
              {isMine && (
                <TouchableOpacity
                  onPress={() => router.push(`/post/edit?id=${post.id}`)}
                >
                  <Text style={{ color: "#007AFF", fontWeight: "bold" }}>
                    編集
                  </Text>
                </TouchableOpacity>
              )}
              {isMine && (
                <TouchableOpacity onPress={deletePost}>
                  <Text
                    style={{
                      color: "red",
                      fontWeight: "bold",
                      marginLeft: 12,
                    }}
                  >
                    削除
                  </Text>
                </TouchableOpacity>
              )}
            </View>

            {/* 投稿画像 */}
            <Image
              source={{ uri: post.image_url }}
              style={{ width: "100%", height: 350 }}
              resizeMode="cover"
            />

            {/* いいね */}
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                padding: 12,
                gap: 10,
              }}
            >
              <TouchableOpacity onPress={toggleLike}>
                <Text style={{ fontSize: 28 }}>{isLiked ? "❤️" : "🤍"}</Text>
              </TouchableOpacity>

              <Text>{likeCount}件のいいね</Text>
            </View>

            {/* キャプション */}
            {post.caption ? (
              <Text style={{ paddingHorizontal: 12, paddingBottom: 10 }}>
                {post.caption}
              </Text>
            ) : null}

            <View
              style={{
                height: 1,
                backgroundColor: "#ddd",
                marginVertical: 10,
              }}
            />

            {/* コメント一覧タイトル */}
            <Text
              style={{
                fontWeight: "bold",
                fontSize: 16,
                paddingHorizontal: 12,
                marginBottom: 10,
              }}
            >
              コメント
            </Text>
          </View>
        }
        renderItem={({ item }) => {
          const isCommentLiked = item.comment_likes?.some(
            (l) => l.user_id === userId
          );

          return (
            <View style={{ flexDirection: "row", padding: 12, gap: 10 }}>
              <Image
                source={{
                  uri:
                    item.profiles?.avatar_url ||
                    "https://placehold.jp/40x40.png",
                }}
                style={{ width: 32, height: 32, borderRadius: 16 }}
              />

              <View style={{ flex: 1 }}>
                <Text style={{ fontWeight: "bold" }}>
                  {item.profiles?.username}
                </Text>
                <Text>{item.content}</Text>
                <TouchableOpacity
                  onPress={() => toggleCommentLike(item.id)}
                  style={{ marginTop: 4 }}
                >
                  <Text>{isCommentLiked ? "❤️" : "🤍"}</Text>
                </TouchableOpacity>
              </View>
            </View>
          );
        }}
      />

      {/* コメント入力 */}
      <View
        style={{
          flexDirection: "row",
          padding: 10,
          borderTopWidth: 1,
          borderColor: "#ddd",
          gap: 8,
        }}
      >
        <TextInput
          placeholder="コメントを入力…"
          value={commentText}
          onChangeText={setCommentText}
          style={{
            flex: 1,
            borderWidth: 1,
            borderColor: "#ccc",
            borderRadius: 20,
            paddingHorizontal: 12,
          }}
        />
        <TouchableOpacity onPress={addComment}>
          <Text style={{ color: "#007AFF", fontWeight: "bold", paddingTop: 8 }}>
            送信
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}
