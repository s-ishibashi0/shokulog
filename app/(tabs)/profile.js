import * as ImagePicker from "expo-image-picker";
import { useEffect, useState } from "react";
import {
  Alert,
  Image,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { supabase } from "../../lib/supabase";

export default function EditProfile() {
  const [username, setUsername] = useState("");
  const [bio, setBio] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");

  useEffect(() => {
    loadProfile();
  }, []);

  // 🔹 プロフィール読込
  async function loadProfile() {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    const { data, error } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .single();

    if (error) {
      console.log(error);
      return;
    }

    setUsername(data.username || "");
    setBio(data.bio || "");
    setAvatarUrl(data.avatar_url || "");
  }

  // 🔹 アバター画像選択 → Base64 で取得 → Storage へアップロード
  async function handlePickAvatar() {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images, // iOS Expo Go で安定
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
      base64: true, // ← 超重要（Blob が使えないため Base64 経由）
    });

    if (result.canceled) return;

    const asset = result.assets[0];
    const base64 = asset.base64;
    const fileName = `${Date.now()}.jpg`;

    try {
      // Base64 → Uint8Array（Supabase が受け取れる形式）
      const binary = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));

      // Storage にアップロード
      const { error: uploadError } = await supabase.storage
        .from("avatars")
        .upload(fileName, binary, {
          contentType: "image/jpeg",
          upsert: true,
        });

      if (uploadError) {
        console.log("Upload error:", uploadError);
        return;
      }

      // 公開URLを取得
      const {
        data: { publicUrl },
      } = supabase.storage.from("avatars").getPublicUrl(fileName);

      setAvatarUrl(publicUrl);

      const {
        data: { user },
      } = await supabase.auth.getUser();

      // DBを更新
      await supabase
        .from("profiles")
        .update({ avatar_url: publicUrl })
        .eq("id", user.id);

      Alert.alert("完了", "プロフィール画像を更新しました！");

    } catch (e) {
      console.log("Avatar upload error:", e);
    }
  }

  // 🔹 名前・bio の保存
  async function saveProfile() {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    const { error } = await supabase
      .from("profiles")
      .update({
        username,
        bio,
      })
      .eq("id", user.id);

    if (error) {
      Alert.alert("エラー", error.message);
      return;
    }

    Alert.alert("保存完了", "プロフィールを更新しました！");
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>プロフィール編集</Text>

      {/* アバター画像 */}
      <TouchableOpacity onPress={handlePickAvatar}>
        <Image
          source={{
            uri: avatarUrl || "https://placehold.co/200x200?text=Avatar",
          }}
          style={styles.avatar}
        />
      </TouchableOpacity>

      {/* ユーザー名 */}
      <TextInput
        placeholder="ユーザー名"
        value={username}
        onChangeText={setUsername}
        style={styles.input}
      />

      {/* 自己紹介 */}
      <TextInput
        placeholder="自己紹介"
        value={bio}
        onChangeText={setBio}
        style={[styles.input, { height: 100 }]}
        multiline
      />

      <TouchableOpacity style={styles.button} onPress={saveProfile}>
        <Text style={styles.buttonText}>保存する</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20 },
  title: { fontSize: 24, fontWeight: "bold", marginBottom: 20 },
  avatar: {
    width: 140,
    height: 140,
    borderRadius: 70,
    alignSelf: "center",
    backgroundColor: "#ddd",
    marginBottom: 20,
  },
  input: {
    borderWidth: 1,
    borderColor: "#ccc",
    padding: 12,
    borderRadius: 8,
    marginBottom: 20,
    fontSize: 16,
  },
  button: {
    backgroundColor: "#2D8CFF",
    padding: 15,
    borderRadius: 10,
  },
  buttonText: {
    textAlign: "center",
    color: "#fff",
    fontWeight: "bold",
    fontSize: 16,
  },
});