import { HttpError } from '../../lib/httpError.ts';
import { userCollection, type SafeUser, type User } from './user.model.ts';

type MeUser = {
  _id: string;
  name: string;
  email: string;
  image: string | null;
  role: User['role'];
  accountStatus: User['accountStatus'];
  storeId: string | null;
  storeName: string | null;
};

async function getMe(user: User | SafeUser): Promise<MeUser> {
  return {
    _id: user._id.toString(),
    name: user.name,
    email: user.email,
    image: user.image ?? null,
    role: user.role,
    accountStatus: user.accountStatus,
    storeId: user.storeId ? user.storeId.toString() : null,
    storeName: user.storeName ?? null,
  };
}

async function updateProfile(userId: User['_id'], body: unknown): Promise<MeUser> {
  const input = (body ?? {}) as Record<string, unknown>;
  const update: { name?: string; image?: string | null } = {};

  if (typeof input.name === 'string' && input.name.trim() !== '') {
    update.name = input.name.trim();
  }
  if (typeof input.image === 'string' || input.image === null) {
    update.image = input.image;
  }

  const updated = await userCollection.findOneAndUpdate(
    { _id: userId },
    { $set: { ...update, updatedAt: new Date() } },
    { returnDocument: 'after' },
  );

  if (!updated) {
    throw new HttpError(404, 'User not found');
  }

  return getMe(updated);
}

export default { getMe, updateProfile };
