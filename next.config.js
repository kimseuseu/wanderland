/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // 예전 빌드 공유 주소(/?page=builds&id=35)를 새 주소(/builds/35)로 보낸다. 미리보기 카드가 붙도록.
  async redirects() {
    return [
      {
        source: '/',
        has: [
          { type: 'query', key: 'page', value: 'builds' },
          { type: 'query', key: 'id', value: '(?<buildId>\\d+)' },
        ],
        destination: '/builds/:buildId',
        permanent: false,
      },
    ];
  },
};

module.exports = nextConfig;
