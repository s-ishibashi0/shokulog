import * as ImagePicker from "expo-image-picker";
import { useState } from "react";
import { Image, Text, TextInput, TouchableOpacity, View } from "react-native";
import { supabase } from "../../lib/supabase";

export default function Post() {
  const [image, setImage] = useState(null);
  const [caption, setCaption] = useState("");
  const [base64Data, setBase64Data] = useState(null);

  // 画像を選択
  async function pickImage() {
    const result = await ImagePicker.launchImageLibraryAsync({
      allowsEditing: false,
      quality: 1,
      base64: true, // ← ★ここが最重要！
    });

    if (!result.canceled && result.assets?.length > 0) {
      setImage(result.assets[0].uri);
      setBase64Data(result.assets[0].base64); // ← Base64 を保存
    }
  }

  // 投稿処理
  async function handleSubmit() {
    if (!image || !base64Data) {
      alert("写真を選んでください");
      return;
    }

    // --- 認証ユーザー取得 ---
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      alert("ログインが必要です");
      return;
    }

    // Base64 → ArrayBuffer
    const arrayBuffer = Uint8Array.from(atob(base64Data), (c) =>
      c.charCodeAt(0)
    );

    const fileName = `${user.id}/${Date.now()}.jpg`;

    // --- Storageへアップロード ---
    const { error: uploadError } = await supabase.storage
      .from("posts")
      .upload(fileName, arrayBuffer, {
        contentType: "image/jpeg",
      });

    if (uploadError) {
      alert("画像アップロードエラー: " + uploadError.message);
      return;
    }

    // 公開URLを取得
    const { data: { publicUrl } } = supabase.storage
      .from("posts")
      .getPublicUrl(fileName);

    // --- DBに投稿追加 ---
    const { error: insertError } = await supabase.from("posts").insert({
      user_id: user.id,
      image_url: publicUrl,
      caption: caption,
    });

    if (insertError) {
      alert("投稿エラー: " + insertError.message);
      return;
    }

    alert("投稿しました！");
    setImage(null);
    setCaption("");
    setBase64Data(null);
  }

  return (
    <View style={{ padding: 20 }}>
      <TouchableOpacity onPress={pickImage} style={{ marginBottom: 20 }}>
        {image ? (
          <Image
            source={{ uri: image }}
            style={{
              width: "100%",
              height: 300,
              borderRadius: 10,
              backgroundColor: "#ddd",
            }}
          />
        ) : (
          <View
            style={{
              width: "100%",
              height: 200,
              backgroundColor: "#eee",
              justifyContent: "center",
              alignItems: "center",
              borderRadius: 10,
            }}
          >
            <Text style={{ color: "#666" }}>写真を選択</Text>
          </View>
        )}
      </TouchableOpacity>

      <TextInput
        placeholder="コメント（任意）"
        value={caption}
        onChangeText={setCaption}
        style={{
          borderWidth: 1,
          borderColor: "#ccc",
          padding: 12,
          borderRadius: 8,
          marginBottom: 20,
        }}
      />

      <TouchableOpacity
        onPress={handleSubmit}
        style={{
          backgroundColor: "black",
          padding: 15,
          borderRadius: 8,
        }}
      >
        <Text style={{ color: "white", textAlign: "center", fontSize: 16 }}>
          投稿する
        </Text>
      </TouchableOpacity>
    </View>
  );
}
