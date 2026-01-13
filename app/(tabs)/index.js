import { useFocusEffect } from "@react-navigation/native";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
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


// 最新コメント件数
const LATEST_COMMENT_LIMIT = 5;

// 🔥 秒なしのフォーマット関数を追加
function formatTime(dateString) {
  return new Intl.DateTimeFormat("ja-JP", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(dateString));
}

export default function Timeline() {
  const router = useRouter();
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState(null);
  const [commentText, setCommentText] = useState({});

  // ログインユーザー取得
  async function loadUser() {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user) setUserId(user.id);
  }

  // 投稿 + プロフィール + いいね + コメント
  async function fetchPosts() {
    const { data, error } = await supabase
      .from("posts")
      .select(`
        id,
        image_url,
        caption,
        created_at,
        profiles (
        id,
          username,
          avatar_url
        ),
        likes ( user_id ),
        comments (
          id,
          content,
          created_at,
          profiles ( username, avatar_url ),
          comment_likes ( user_id )
        )
      `)
      .order("created_at", { ascending: false });

    if (error) {
      console.log("❌ fetchPosts error:", error);
      return;
    }

    const processed = data.map((post) => ({
      ...post,
      latest_comments: post.comments
        ?.sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
        .slice(0, LATEST_COMMENT_LIMIT),
    }));

    setPosts(processed);
    setLoading(false);
  }

  useEffect(() => {
    loadUser();
    fetchPosts();
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchPosts();
    }, [])
  );

  // いいね ON/OFF
  async function toggleLike(postId) {
    const target = posts.find((p) => p.id === postId);
    const alreadyLiked = target?.likes?.some((l) => l.user_id === userId);

    if (alreadyLiked) {
      await supabase
        .from("likes")
        .delete()
        .eq("user_id", userId)
        .eq("post_id", postId);
    } else {
      await supabase.from("likes").insert({
        user_id: userId,
        post_id: postId,
      });
    }
    fetchPosts();
  }

  // コメントに「いいね」
  async function toggleCommentLike(commentId) {
    if (!userId) return;

    const { data: exists } = await supabase
      .from("comment_likes")
      .select("id")
      .eq("comment_id", commentId)
      .eq("user_id", userId)
      .maybeSingle();

    if (exists) {
      await supabase
        .from("comment_likes")
        .delete()
        .eq("comment_id", commentId)
        .eq("user_id", userId);
    } else {
      await supabase.from("comment_likes").insert({
        user_id: userId,
        comment_id: commentId,
      });
    }

    fetchPosts();
  }

  // コメント追加
  async function addComment(postId) {
    const content = commentText[postId];
    if (!content?.trim()) return;

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return alert("ログインしてください");

    await supabase.from("comments").insert({
      user_id: user.id,
      post_id: postId,
      content: content.trim(),
    });

    setCommentText((prev) => ({ ...prev, [postId]: "" }));
    fetchPosts();
  }

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  // --- 投稿1件のUI ---
  const renderItem = ({ item }) => {
    const likeCount = item.likes?.length ?? 0;
    const isLiked = item.likes?.some((l) => l.user_id === userId);

    return (
      <View
        style={{
          marginBottom: 20,
          backgroundColor: "#fff",
          borderRadius: 10,
          overflow: "hidden",
        }}
      >
        {/* --- プロフィール --- */}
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
              uri: item.profiles?.avatar_url || "https://placehold.jp/80x80.png",
            }}
            style={{
              width: 40,
              height: 40,
              borderRadius: 20,
              backgroundColor: "#ddd",
            }}
          />
          <TouchableOpacity onPress={() => router.push(`/user/${item.profiles?.id}`)}>
            <Text style={{ fontSize: 16, fontWeight: "bold" }}>
              {item.profiles?.username ?? "名無しさん"}
            </Text>
          </TouchableOpacity>

        </View>

        {/* --- 投稿画像 --- */}
        <Image
          source={{ uri: item.image_url }}
          style={{ width: "100%", height: 300 }}
        />

        {/* --- 投稿下部 --- */}
        <View style={{ padding: 12 }}>
          {/* いいね */}
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            <TouchableOpacity onPress={() => toggleLike(item.id)}>
              <Text style={{ fontSize: 22 }}>{isLiked ? "❤️" : "🤍"}</Text>
            </TouchableOpacity>
            <Text style={{ marginLeft: 6 }}>{likeCount}件のいいね</Text>
          </View>

          {/* キャプション */}
          {item.caption ? (
            <Text style={{ marginTop: 8, fontSize: 15 }}>{item.caption}</Text>
          ) : null}

          {/* --- 最新コメント --- */}
          <View style={{ marginTop: 12 }}>
            {item.latest_comments.map((c) => {
              const isCommentLiked = c.comment_likes?.some(
                (l) => l.user_id === userId
              );

              return (
                <View
                  key={c.id}
                  style={{ flexDirection: "row", marginBottom: 6, gap: 8 }}
                >
                  <Image
                    source={{
                      uri:
                        c.profiles?.avatar_url ||
                        "https://placehold.jp/40x40.png",
                    }}
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: 14,
                    }}
                  />

                  <View style={{ flex: 1 }}>
                    <Text style={{ fontWeight: "bold" }}>
                      {c.profiles?.username ?? "名無しさん"}
                    </Text>
                    <Text>{c.content}</Text>

                    {/* コメントいいね */}
                    <View
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        marginTop: 4,
                      }}
                    >
                      <TouchableOpacity onPress={() => toggleCommentLike(c.id)}>
                        <Text style={{ fontSize: 16 }}>
                          {isCommentLiked ? "❤️" : "🤍"}
                        </Text>
                      </TouchableOpacity>
                      <Text style={{ marginLeft: 4, fontSize: 12 }}>
                        {c.comment_likes?.length ?? 0}件
                      </Text>
                    </View>
                  </View>
                </View>
              );
            })}
          </View>

          {/* --- 投稿日時（秒なし） --- */}
          <Text style={{ fontSize: 12, color: "#666", marginTop: 6 }}>
            {formatTime(item.created_at)}
          </Text>

          {/* コメント入力欄 */}
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              marginTop: 10,
              gap: 8,
            }}
          >
            <TextInput
              placeholder="コメントを入力…"
              value={commentText[item.id] || ""}
              onChangeText={(text) =>
                setCommentText((prev) => ({ ...prev, [item.id]: text }))
              }
              style={{
                flex: 1,
                borderWidth: 1,
                borderColor: "#ccc",
                borderRadius: 20,
                paddingHorizontal: 12,
                paddingVertical: 6,
              }}
            />

            <TouchableOpacity onPress={() => addComment(item.id)}>
              <Text style={{ color: "#007AFF", fontWeight: "bold" }}>送信</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  };

  return (
    <FlatList
      data={posts}
      keyExtractor={(item) => item.id}
      renderItem={renderItem}
      contentContainerStyle={{ padding: 15 }}
    />
  );
}
