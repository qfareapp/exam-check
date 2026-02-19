import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Image } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system';
import { colors, spacing } from '../theme/tokens';
import api from '../api/client';

export default function SerialImagePicker({ images, onChange, title }) {
  const [warning, setWarning] = React.useState('');
  const [pickerError, setPickerError] = React.useState('');

  const readBase64FromUri = async (uri) => {
    if (!uri) return '';
    return FileSystem.readAsStringAsync(uri, {
      encoding: FileSystem.EncodingType.Base64,
    });
  };

  const checkBlurQuality = async (asset) => {
    const mime = String(asset?.mimeType || '').toLowerCase();
    if (!asset?.base64 || mime.includes('pdf')) return;

    try {
      const { data } = await api.post('/quality/blur-check', {
        image: {
          base64: asset.base64,
          mimeType: asset.mimeType || 'image/jpeg',
        },
      });

      if (data?.isBlurry) {
        setWarning(
          `Low sharpness warning (score ${data.blurScore}). Keep full page in frame, avoid shadows, and reduce tilt.`
        );
      } else {
        setWarning('');
      }
    } catch (_err) {
      // Non-blocking: blur check should not block uploads.
    }
  };

  const pushAsset = (asset) => {
    setPickerError('');
    onChange([
      ...images,
      {
        uri: asset.uri,
        base64: asset.base64 || '',
        mimeType: asset.mimeType || 'image/jpeg',
        name: asset.name || '',
      },
    ]);

    checkBlurQuality(asset);
  };

  const captureImage = async () => {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (permission.status !== 'granted') {
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      quality: 1,
      allowsEditing: true,
      base64: true,
    });

    if (!result.canceled && result.assets?.[0]?.uri) {
      pushAsset(result.assets[0]);
    }
  };

  const uploadImage = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (permission.status !== 'granted') {
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 1,
      allowsEditing: true,
      base64: true,
    });

    if (!result.canceled && result.assets?.[0]?.uri) {
      pushAsset(result.assets[0]);
    }
  };

  const uploadPdf = async () => {
    try {
      setPickerError('');
      const result = await DocumentPicker.getDocumentAsync({
        type: 'application/pdf',
        copyToCacheDirectory: true,
        multiple: false,
      });

      if (result.canceled || !result.assets?.[0]?.uri) {
        return;
      }

      const asset = result.assets[0];
      let base64 = '';

      try {
        base64 = await readBase64FromUri(asset.uri);
      } catch (_firstErr) {
        // Fallback for providers that return content URIs not directly readable.
        const fallbackUri = `${FileSystem.cacheDirectory || ''}${Date.now()}-${asset.name || 'upload.pdf'}`;
        await FileSystem.copyAsync({ from: asset.uri, to: fallbackUri });
        base64 = await readBase64FromUri(fallbackUri);
      }

      if (!base64) {
        setPickerError('Could not read selected PDF. Try a smaller file or re-export the PDF and upload again.');
        return;
      }

      pushAsset({
        uri: asset.uri,
        base64,
        mimeType: 'application/pdf',
        name: asset.name || 'document.pdf',
      });
    } catch (_err) {
      setPickerError('PDF selection failed. Please try again.');
    }
  };

  const removeAt = (idx) => {
    const next = images.filter((_, i) => i !== idx);
    onChange(next);
  };

  return (
    <View style={styles.wrap}>
      <Text style={styles.title}>{title}</Text>
      <View style={styles.tipBox}>
        <Text style={styles.tipText}>Tips: keep full page inside frame, avoid shadows, and hold camera straight.</Text>
      </View>
      {warning ? (
        <View style={styles.warnBox}>
          <Text style={styles.warnText}>{warning}</Text>
        </View>
      ) : null}
      {pickerError ? (
        <View style={styles.warnBox}>
          <Text style={styles.warnText}>{pickerError}</Text>
        </View>
      ) : null}
      <TouchableOpacity onPress={captureImage} style={styles.btn}>
        <Text style={styles.btnText}>Capture Page</Text>
      </TouchableOpacity>
      <TouchableOpacity onPress={uploadImage} style={styles.btnSecondary}>
        <Text style={styles.btnSecondaryText}>Upload Image (JPG/PNG)</Text>
      </TouchableOpacity>
      <TouchableOpacity onPress={uploadPdf} style={styles.btnSecondary}>
        <Text style={styles.btnSecondaryText}>Upload PDF</Text>
      </TouchableOpacity>

      <View>
        {images.map((item, index) => (
          <View style={styles.row} key={`${item.uri || item}-${index}`}>
            {String(item.mimeType || '').includes('pdf') ? (
              <View style={styles.pdfThumb}>
                <Text style={styles.pdfText}>PDF</Text>
              </View>
            ) : (
              <Image source={{ uri: item.uri || item }} style={styles.thumb} />
            )}
            <Text style={styles.serial}>Page {index + 1}</Text>
            <TouchableOpacity onPress={() => removeAt(index)}>
              <Text style={styles.remove}>Remove</Text>
            </TouchableOpacity>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: spacing.md },
  title: { fontSize: 16, fontWeight: '700', color: colors.slate, marginBottom: spacing.sm },
  btn: {
    backgroundColor: colors.oak,
    borderRadius: 12,
    alignItems: 'center',
    padding: spacing.sm,
    marginBottom: spacing.sm,
  },
  btnText: { color: colors.white, fontWeight: '700' },
  tipBox: {
    backgroundColor: '#ecfeff',
    borderRadius: 10,
    padding: spacing.sm,
    marginBottom: spacing.sm,
  },
  tipText: { color: '#155e75', fontWeight: '600', fontSize: 12 },
  warnBox: {
    backgroundColor: '#fff7ed',
    borderRadius: 10,
    padding: spacing.sm,
    marginBottom: spacing.sm,
  },
  warnText: { color: '#9a3412', fontWeight: '600', fontSize: 12 },
  btnSecondary: {
    borderWidth: 1,
    borderColor: colors.oak,
    borderRadius: 12,
    alignItems: 'center',
    padding: spacing.sm,
    marginBottom: spacing.sm,
    backgroundColor: colors.white,
  },
  btnSecondaryText: { color: colors.oak, fontWeight: '700' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.white,
    borderRadius: 10,
    padding: spacing.sm,
    marginBottom: spacing.xs,
  },
  thumb: { width: 46, height: 46, borderRadius: 8, marginRight: spacing.sm },
  pdfThumb: {
    width: 46,
    height: 46,
    borderRadius: 8,
    marginRight: spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fee2e2',
  },
  pdfText: { color: '#991b1b', fontWeight: '800', fontSize: 11 },
  serial: { flex: 1, color: colors.slate, fontWeight: '600' },
  remove: { color: colors.danger, fontWeight: '700' },
});
