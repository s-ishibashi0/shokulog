import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Image,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";
import { supabase } from "../../lib/supabase";

export default function EditPost() {
  const { id } = useLocalSearchParams(); // /post/edit?id=xxxx から取得
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [caption, setCaption] = useState("");
  const [imageUrl, setImageUrl] = useState("");

  // 投稿を読み込む
  async function loadPost() {
    if (!id) return;

    const { data, error } = await supabase
      .from("posts")
      .select("id, image_url, caption, created_at")
      .eq("id", id)
      .single();

    if (error) {
      console.log("loadPost error:", error);
      Alert.alert("エラー", "投稿の読み込みに失敗しました");
      return;
    }

    setCaption(data.caption || "");
    setImageUrl(data.image_url);
    setLoading(false);
  }

  useEffect(() => {
    loadPost();
  }, [id]);

  // 保存ボタン処理（キャプションのみ更新）
  async function handleSave() {
    if (!id) return;

    const { error } = await supabase
      .from("posts")
      .update({ caption })
      .eq("id", id);

    if (error) {
      console.log("update error:", error);
      Alert.alert("エラー", "更新に失敗しました");
      return;
    }

    Alert.alert("保存しました", "投稿を更新しました");
    router.back(); // 前の画面（マイページ）に戻る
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
      <Text style={{ fontSize: 20, fontWeight: "bold", marginBottom: 16 }}>
        投稿を編集
      </Text>

      {/* 画像プレビュー（編集はせず表示だけ） */}
      {imageUrl ? (
        <Image
          source={{ uri: imageUrl }}
          style={{
            width: "100%",
            height: 250,
            borderRadius: 12,
            marginBottom: 16,
            backgroundColor: "#eee",
          }}
        />
      ) : null}

      {/* キャプション入力 */}
      <TextInput
        placeholder="キャプションを編集"
        value={caption}
        onChangeText={setCaption}
        multiline
        style={{
          borderWidth: 1,
          borderColor: "#ccc",
          borderRadius: 10,
          padding: 12,
          minHeight: 100,
          textAlignVertical: "top",
        }}
      />

      {/* 保存ボタン */}
      <TouchableOpacity
        onPress={handleSave}
        style={{
          backgroundColor: "#007AFF",
          padding: 14,
          borderRadius: 10,
          marginTop: 20,
        }}
      >
        <Text
          style={{
            color: "#fff",
            textAlign: "center",
            fontWeight: "bold",
            fontSize: 16,
          }}
        >
          保存する
        </Text>
      </TouchableOpacity>
    </View>
  );
}
